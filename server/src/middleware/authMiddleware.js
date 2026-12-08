// Authorization Middleware used to protect routes that require authentication

import jwt from "jsonwebtoken";
import { logger } from "../config/logger.js";

export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized access. No token provided.",
    });
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error("JWT_SECRET is not configured."));
  }

  try {
    const token = authHeader.slice("Bearer ".length).trim();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.sub };
    return next();
  } catch (error) {
    logger.debug({ err: error, requestId: req.id }, "Token verification failed");
    return res.status(401).json({
      success: false,
      message: "Authentication failed. Please sign in again.",
    });
  }
}
