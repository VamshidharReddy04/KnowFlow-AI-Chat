import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import multer from "multer";
import pinoHttp from "pino-http";

import chatRoutes from "./routes/chatRoutes.js";
import connectDB from "./config/database.js";
import conversationRoute from "./routes/conversationRoute.js";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import { validateEnvironment } from "./config/environment.js";
import { logger } from "./config/logger.js";
import { resumePendingDocumentProcessing } from "./services/documentProcessingQueue.js";

const app = express();
const PORT = process.env.PORT || 5000;
app.disable("x-powered-by");

async function closeDependencies() {
  try {
    await mongoose.disconnect();
    return true;
  } catch (error) {
    logger.error({ err: error }, "MongoDB shutdown failed");
    return false;
  }
}

if (process.env.TRUST_PROXY) {
  const trustedProxySetting = process.env.TRUST_PROXY;
  app.set(
    "trust proxy",
    /^\d+$/.test(trustedProxySetting)
      ? Number(trustedProxySetting)
      : trustedProxySetting,
  );
}

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.use(helmet());
app.use(pinoHttp({ logger }));
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "KnowFlow API is running",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, status: "live" });
});

app.get("/api/health/ready", (req, res) => {
  const ready = mongoose.connection.readyState === 1;

  res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? "ready" : "not-ready",
    dependencies: {
      mongodb: mongoose.connection.readyState === 1 ? "ready" : "unavailable",
    },
  });
});

app.use("/api/conversations", conversationRoute);
app.use("/api/chat", chatRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({
      success: false,
      message:
        status === 413 ? "File size must not exceed 10 MB." : error.message,
    });
  }

  logger.error({ err: error, requestId: req.id }, "Unhandled request error");
  const status = error.message?.includes("not allowed by CORS")
    ? 403
    : error.type === "entity.too.large"
      ? 413
      : error.type === "entity.parse.failed"
        ? 400
        : error.status || 500;
  return res.status(status).json({
    success: false,
    message:
      status === 403
        ? "Request origin is not allowed."
        : status === 413
          ? "Request payload is too large."
          : status === 400 && error.status === 400
            ? error.message
            : "Request failed.",
    requestId: req.id,
  });
});

async function startServer() {
  try {
    validateEnvironment();
    await connectDB();
    await resumePendingDocumentProcessing();

    return await new Promise((resolve, reject) => {
      const listener = app.listen(PORT, () => {
        logger.info({ port: PORT }, "KnowFlow API started");
        resolve(listener);
      });
      listener.once("error", reject);
    });
  } catch (error) {
    logger.fatal({ err: error }, "KnowFlow API startup failed");
    await closeDependencies();
    process.exitCode = 1;
    return null;
  }
}

const server = await startServer();

async function shutdown(signal) {
  logger.info({ signal }, "Shutting down KnowFlow API");
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  } catch (error) {
    logger.error({ err: error }, "API listener shutdown failed");
    process.exitCode = 1;
  } finally {
    if (!(await closeDependencies())) process.exitCode = 1;
  }
}

process.once("SIGINT", () => {
  shutdown("SIGINT").catch((error) => {
    logger.error({ err: error }, "API shutdown failed");
    process.exitCode = 1;
  });
});
process.once("SIGTERM", () => {
  shutdown("SIGTERM").catch((error) => {
    logger.error({ err: error }, "API shutdown failed");
    process.exitCode = 1;
  });
});
