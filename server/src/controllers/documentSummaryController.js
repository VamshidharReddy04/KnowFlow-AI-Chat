import mongoose from "mongoose";
import { logger } from "../config/logger.js";
import Document from "../models/document.js";
import {
  addMessage,
  getConversation,
} from "../services/conversationServices.js";
import { generateDocumentSummary } from "../services/aiService.js";

const MAX_SUMMARY_DOCUMENTS = 5;

export async function summarizeDocuments(req, res) {
  const { conversationId, documentIds } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(conversationId) ||
    !Array.isArray(documentIds) ||
    documentIds.length === 0 ||
    documentIds.length > MAX_SUMMARY_DOCUMENTS ||
    documentIds.some((id) => !mongoose.Types.ObjectId.isValid(id))
  ) {
    return res.status(400).json({
      success: false,
      message: `A conversation and between 1 and ${MAX_SUMMARY_DOCUMENTS} valid document IDs are required.`,
    });
  }

  try {
    const conversation = await getConversation(conversationId, req.user.id);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const documents = await Document.find({
      _id: { $in: [...new Set(documentIds)] },
      userId: req.user.id,
      status: "processed",
    })
      .select("originalName mimeType extractedText")
      .lean();

    if (documents.length !== new Set(documentIds).size) {
      return res.status(409).json({
        success: false,
        message: "All selected documents must be processed and belong to you.",
      });
    }

    const summary = await generateDocumentSummary(documents);
    conversation.documentIds = documents.map((document) => document._id);
    await conversation.save();

    const attachments = documents.map((document) => ({
      documentId: document._id,
      originalName: document.originalName,
      mimeType: document.mimeType,
    }));

    await addMessage(
      conversationId,
      req.user.id,
      "user",
      "Summarize the selected document(s).",
      attachments,
    );
    await addMessage(conversationId, req.user.id, "assistant", summary);

    return res.status(200).json({ success: true, summary });
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id, conversationId },
      "Document summary failed",
    );
    return res.status(502).json({
      success: false,
      message: "Unable to summarize the selected documents. Please try again.",
      requestId: req.id,
    });
  }
}
