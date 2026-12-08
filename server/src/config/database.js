import mongoose from "mongoose";
import { logger } from "./logger.js";

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("Missing MONGODB_URI environment variable");
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    ...(process.env.MONGODB_DB_NAME
      ? { dbName: process.env.MONGODB_DB_NAME }
      : {}),
  });
  logger.info("MongoDB connected");
};

export default connectDB;
