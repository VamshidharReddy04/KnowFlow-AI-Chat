import express from "express";

import {
  uploadDocument,
  deleteDocument,
  getUserDocuments,
  getDocumentStatus,
  renameDocument,
} from "../controllers/documentController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import {
  apiRateLimit,
  chatRateLimit,
  uploadRateLimit,
} from "../middleware/rateLimitMiddleware.js";
import { summarizeDocuments } from "../controllers/documentSummaryController.js";

const router = express.Router();

router.use(authMiddleware, apiRateLimit);
router.post(
  "/upload",
  uploadRateLimit,
  upload.single("document"),
  uploadDocument,
);

router.get("/", getUserDocuments);
router.post("/summary", chatRateLimit, summarizeDocuments);
router.patch("/:id", renameDocument);
router.delete("/:id", deleteDocument);
router.get("/:id", getDocumentStatus);

export default router;
