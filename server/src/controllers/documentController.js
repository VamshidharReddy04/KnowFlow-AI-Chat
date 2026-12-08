import Document from "../models/document.js";
import mongoose from "mongoose";
import DocumentChunk from "../models/documentChunk.js";
import Conversation from "../models/conversation.js";
import { enqueueDocumentProcessing } from "../services/documentProcessingQueue.js";
import { logger } from "../config/logger.js";
import {
  deleteDocumentFile,
  storeDocumentFile,
} from "../services/documentFileService.js";

export async function uploadDocument(req, res) {
  let document = null;
  let sourceFileId = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a document to upload.",
      });
    }

    document = await Document.create({
      userId: req.user.id,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      status: "queued",
    });

    sourceFileId = await storeDocumentFile(req.file, document._id);
    document.sourceFileId = sourceFileId;
    await document.save();

    enqueueDocumentProcessing(document._id);

    return res.status(202).json({
      success: true,
      message: "Document uploaded. Processing has started.",
      document: {
        id: document._id,
        originalName: document.originalName,
        mimeType: document.mimeType,
        size: document.size,
        pageCount: document.pageCount,
        chunkCount: document.chunkCount,
        status: document.status,
        createdAt: document.createdAt,
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Document upload failed");

    if (sourceFileId) {
      try {
        await deleteDocumentFile(sourceFileId);
      } catch (cleanupError) {
        logger.error({ err: cleanupError }, "Document upload cleanup failed");
      }
    }

    if (document) {
      try {
        await Promise.all([
          DocumentChunk.deleteMany({ documentId: document._id }),
          Document.deleteOne({ _id: document._id }),
        ]);
      } catch (cleanupError) {
        logger.error(
          { err: cleanupError, documentId: document._id.toString() },
          "Document upload metadata cleanup failed",
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: "Unable to start document processing.",
    });
  }
}

export async function getUserDocuments(req, res) {
  try {
    const documents = await Document.find({
      userId: req.user.id,
    })
      .select("-extractedText -sourceFileId -processingError")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      documents,
    });
  } catch (error) {
    logger.error({ err: error }, "Unable to retrieve documents");

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve documents.",
    });
  }
}

export async function getDocumentStatus(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid document ID.",
    });
  }

  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).select("originalName mimeType size pageCount chunkCount status processingError createdAt");

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    return res.status(200).json({ success: true, document });
  } catch (error) {
    logger.error({ err: error }, "Unable to retrieve document status");
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve document status.",
    });
  }
}

export async function renameDocument(req, res) {
  const { id } = req.params;
  const name = req.body?.name;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid document ID.",
    });
  }
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 120 ||
    /[\\/\r\n]/.test(name)
  ) {
    return res.status(400).json({
      success: false,
      message: "Document name must be 1 to 120 characters without a path.",
    });
  }

  try {
    const document = await Document.findOne({
      _id: id,
      userId: req.user.id,
    });
    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    const currentExtension = document.originalName.match(/\.[^.]+$/)?.[0] || "";
    const newExtension = name.trim().match(/\.[^.]+$/)?.[0] || "";
    if (currentExtension.toLowerCase() !== newExtension.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Keep the document's current file extension when renaming it.",
      });
    }

    document.originalName = name.trim();
    await document.save();
    return res.status(200).json({ success: true, document });
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id },
      "Document rename failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to rename document.",
    });
  }
}

export async function deleteDocument(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid document ID.",
    });
  }

  try {
    const document = await Document.findOne({
      _id: id,
      userId: req.user.id,
    });
    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }
    if (["queued", "processing"].includes(document.status)) {
      return res.status(409).json({
        success: false,
        message: "Wait for document processing to finish before deleting it.",
      });
    }

    if (document.sourceFileId) {
      await deleteDocumentFile(document.sourceFileId);
    }
    await DocumentChunk.deleteMany({
      documentId: document._id,
      userId: req.user.id,
    });
    await Conversation.updateMany(
      { user: req.user.id },
      { $pull: { documentIds: document._id } },
    );
    await Document.deleteOne({ _id: document._id, userId: req.user.id });

    return res.status(200).json({
      success: true,
      message: "Document deleted.",
    });
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id, documentId: id },
      "Document deletion failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to delete document.",
    });
  }
}
