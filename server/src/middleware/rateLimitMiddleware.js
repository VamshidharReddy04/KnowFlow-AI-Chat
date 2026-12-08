import { ipKeyGenerator, rateLimit } from "express-rate-limit";

function createLimiter({ limit, windowMs, authenticated = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(authenticated
      ? {
          keyGenerator: (req) =>
            req.user?.id || ipKeyGenerator(req.ip || "127.0.0.1"),
        }
      : {}),
    handler(_req, res) {
      res.status(429).json({
        success: false,
        message: "Too many requests. Please try again later.",
      });
    },
  });
}

export const authRateLimit = createLimiter({
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

export const apiRateLimit = createLimiter({
  limit: 120,
  windowMs: 60 * 1000,
  authenticated: true,
});

export const chatRateLimit = createLimiter({
  limit: 30,
  windowMs: 60 * 1000,
  authenticated: true,
});

export const uploadRateLimit = createLimiter({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  authenticated: true,
});
