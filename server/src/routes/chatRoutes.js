// chatRoute is a route handler for chat-related API endpoints.
// It defines a POST endpoint that receives a message from the client, processes it, and returns a response.

import express from "express";
import { chatController } from "../controllers/chatController.js";
// import the chatController function from the chatController module
import { authMiddleware } from "../middleware/authMiddleware.js";
import {
  apiRateLimit,
  chatRateLimit,
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router(); // Create a new Express router instance

// Define a protected POST route for handling chat messages
router.post("/", authMiddleware, apiRateLimit, chatRateLimit, chatController);

export default router;
