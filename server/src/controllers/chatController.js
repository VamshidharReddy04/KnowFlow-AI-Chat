import mongoose from "mongoose";
import Document from "../models/document.js";
import DocumentChunk from "../models/documentChunk.js";
import { logger } from "../config/logger.js";
import { generateAIResponse } from "../services/aiService.js";
import {
  getConversation,
  addMessage,
} from "../services/conversationServices.js";
import { buildConversationContext } from "../services/memoryService.js";
import {
  buildDocumentContext,
  retrieveRelevantChunks,
  rewriteRetrievalQuery,
} from "../services/retrievalService.js";
import { generateEmbedding } from "../services/embeddingService.js";

const MAX_CONVERSATION_DOCUMENTS = 5;

function getRequestedDocumentIds(body, conversation) {
  if (Array.isArray(body.documentIds)) return [...new Set(body.documentIds)];
  if (body.documentId) return [body.documentId];
  if (body.attachedDocumentId) return [body.attachedDocumentId];
  return (conversation.documentIds || []).map((id) => id.toString());
}

export async function chatController(req, res) {
  try {
    const { conversationId, messages } = req.body;
    const userId = req.user.id;

    if (!conversationId) {
      return res.status(400).json({
        success: false,
        message: "Conversation ID is required.",
      });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Messages are required.",
      });
    }

    const conversation = await getConversation(conversationId, userId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const latestUserMessage = messages[messages.length - 1];
    if (
      !latestUserMessage ||
      latestUserMessage.role !== "user" ||
      typeof latestUserMessage.content !== "string" ||
      !latestUserMessage.content.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid user message is required.",
      });
    }

    const documentIds = getRequestedDocumentIds(req.body, conversation);
    if (documentIds.length > MAX_CONVERSATION_DOCUMENTS) {
      return res.status(400).json({
        success: false,
        message: `Select no more than ${MAX_CONVERSATION_DOCUMENTS} documents.`,
      });
    }

    if (documentIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        success: false,
        message: "One or more document IDs are invalid.",
      });
    }

    const selectedDocuments = documentIds.length
      ? await Document.find({ _id: { $in: documentIds }, userId }).lean()
      : [];

    if (selectedDocuments.length !== documentIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected documents were not found.",
      });
    }

    const pendingDocument = selectedDocuments.find(
      (document) => document.status !== "processed",
    );
    if (pendingDocument) {
      return res.status(409).json({
        success: false,
        message: `${pendingDocument.originalName} is not ready for chat yet.`,
      });
    }

    conversation.documentIds = selectedDocuments.map((document) => document._id);
    await conversation.save();

    let documentContext = "";
    if (selectedDocuments.length) {
      const documentChunks = await DocumentChunk.find({
        documentId: { $in: selectedDocuments.map((document) => document._id) },
        userId,
      })
        .select("documentId userId content embedding chunkIndex")
        .sort({ documentId: 1, chunkIndex: 1 })
        .lean();

      if (!documentChunks.length) {
        return res.status(409).json({
          success: false,
          message: "No processed chunks were found for the selected documents.",
        });
      }

      const documentNames = new Map(
        selectedDocuments.map((document) => [
          document._id.toString(),
          document.originalName,
        ]),
      );
      const chunksWithSources = documentChunks.map((chunk) => ({
        ...chunk,
        originalName: documentNames.get(chunk.documentId.toString()),
      }));
      const retrievalQuery = rewriteRetrievalQuery(
        latestUserMessage.content,
        conversation.messages,
      );
      const hasEmbeddings = chunksWithSources.some(
        (chunk) =>
          Array.isArray(chunk.embedding) &&
          chunk.embedding.length === 384 &&
          chunk.embedding.every(Number.isFinite),
      );
      const queryEmbedding = hasEmbeddings
        ? await generateEmbedding(retrievalQuery)
        : null;
      const relevantChunks = retrieveRelevantChunks(
        chunksWithSources,
        { text: retrievalQuery, embedding: queryEmbedding },
        4,
      );

      documentContext = buildDocumentContext(
        relevantChunks,
        undefined,
        retrievalQuery,
      );
      logger.info(
        {
          conversationId,
          documentCount: selectedDocuments.length,
          availableChunks: documentChunks.length,
          selectedChunks: relevantChunks.length,
          retrievalMethod: queryEmbedding ? "hybrid" : "keyword",
        },
        "Document retrieval completed",
      );
    }

    const attachments = selectedDocuments.map((document) => ({
      documentId: document._id,
      originalName: document.originalName,
      mimeType: document.mimeType,
    }));

    await addMessage(
      conversationId,
      userId,
      "user",
      latestUserMessage.content.trim(),
      attachments,
    );

    const updatedConversation = await getConversation(conversationId, userId);
    if (!updatedConversation) {
      throw new Error("Unable to retrieve updated conversation.");
    }

    const messagesForAI = buildConversationContext(
      updatedConversation.messages,
      12,
    );
    const stream = await generateAIResponse(messagesForAI, documentContext, {
      documentAttached: selectedDocuments.length > 0,
    });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let assistantResponse = "";

    for await (const chunk of stream) {
      const content = chunk.choices?.[0]?.delta?.content;
      if (typeof content !== "string" || !content) continue;

      assistantResponse += content;
      res.write(`data: ${JSON.stringify(content)}\n\n`);
    }

    if (assistantResponse.trim()) {
      await addMessage(
        conversationId,
        userId,
        "assistant",
        assistantResponse,
      );
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id, conversationId: req.body?.conversationId },
      "Chat request failed",
    );

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to process the chat request. Please try again.",
        requestId: req.id,
      });
    }

    if (!res.writableEnded) {
      res.write(
        `event: error\ndata: ${JSON.stringify({
          message: "The assistant could not complete this response.",
          requestId: req.id,
        })}\n\n`,
      );
      res.end();
    }
  }
}
