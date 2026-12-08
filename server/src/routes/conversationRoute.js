import express from "express";
import {
  getConversation,
  createConversation,
  deleteConversation,
  getConversations,
  renameConversation,
} from "../controllers/conversationController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { apiRateLimit } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// All conversation routes require authentication.
router.use(authMiddleware, apiRateLimit);

// POST
router.post("/", createConversation);

// GET
router.get("/", getConversations);

// GET Id
router.get("/:id", getConversation);
router.patch("/:id", renameConversation);
router.delete("/:id", deleteConversation);

export default router;
