import Document from "../models/document.js";
import { logger } from "../config/logger.js";
import {
  markDocumentProcessingFailed,
  processDocument,
} from "./documentProcessingService.js";

const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 2000;
const pendingDocuments = [];
const scheduledDocumentIds = new Set();
let isProcessing = false;

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function processPendingDocuments() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    while (pendingDocuments.length) {
      const job = pendingDocuments.shift();

      try {
        await processDocument(job.documentId);
        scheduledDocumentIds.delete(job.documentId);
        logger.info(
          { documentId: job.documentId },
          "Document processing completed",
        );
      } catch (error) {
        if (job.attempt < MAX_ATTEMPTS) {
          logger.warn(
            {
              err: error,
              documentId: job.documentId,
              attempt: job.attempt,
            },
            "Document processing attempt failed; retrying",
          );
          await delay(RETRY_DELAY_MS * 2 ** (job.attempt - 1));
          pendingDocuments.push({
            documentId: job.documentId,
            attempt: job.attempt + 1,
          });
          continue;
        }

        logger.error(
          { err: error, documentId: job.documentId },
          "Document processing failed after all retries",
        );
        try {
          await markDocumentProcessingFailed(job.documentId, error);
        } catch (cleanupError) {
          logger.error(
            { err: cleanupError, documentId: job.documentId },
            "Unable to finalize failed document processing",
          );
        }
        scheduledDocumentIds.delete(job.documentId);
      }
    }
  } finally {
    isProcessing = false;
  }
}

export function enqueueDocumentProcessing(documentId) {
  const normalizedId = documentId.toString();
  if (scheduledDocumentIds.has(normalizedId)) return;

  scheduledDocumentIds.add(normalizedId);
  pendingDocuments.push({ documentId: normalizedId, attempt: 1 });
  void processPendingDocuments();
}

export async function resumePendingDocumentProcessing() {
  const documents = await Document.find({
    status: { $in: ["queued", "processing"] },
  })
    .select("_id")
    .sort({ createdAt: 1 })
    .lean();

  documents.forEach((document) => enqueueDocumentProcessing(document._id));
  logger.info(
    { pendingDocuments: documents.length },
    "Pending document processing resumed",
  );
}
