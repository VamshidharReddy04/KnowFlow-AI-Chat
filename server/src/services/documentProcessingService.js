import Document from "../models/document.js";
import DocumentChunk from "../models/documentChunk.js";
import { logger } from "../config/logger.js";
import { splitTextIntoChunks } from "./chunkingService.js";
import { extractDocumentText } from "./documentService.js";
import { generateEmbeddings } from "./embeddingService.js";
import {
  deleteDocumentFile,
  readDocumentFile,
} from "./documentFileService.js";

export async function processDocument(documentId) {
  const document = await Document.findById(documentId);

  if (!document) {
    throw new Error(`Document ${documentId} no longer exists.`);
  }

  if (document.status === "processed") return;
  if (!document.sourceFileId) {
    throw new Error(`Document ${documentId} has no source file.`);
  }

  await Document.updateOne(
    { _id: documentId },
    { $set: { status: "processing" }, $unset: { processingError: "" } },
  );

  const fileBuffer = await readDocumentFile(document.sourceFileId);
  const { text, pageCount } = await extractDocumentText({
    buffer: fileBuffer,
    originalname: document.originalName,
  });
  const chunks = splitTextIntoChunks(text, 500, 75);

  if (!chunks.length) {
    throw new Error("No readable text chunks were generated.");
  }

  const embeddings = await generateEmbeddings(
    chunks.map((chunk) => chunk.content),
  );

  await DocumentChunk.deleteMany({ documentId: document._id });
  await DocumentChunk.insertMany(
    chunks.map((chunk, index) => ({
      documentId: document._id,
      userId: document.userId,
      content: chunk.content,
      chunkIndex: chunk.index,
      embedding: embeddings[index],
    })),
  );

  await Document.updateOne(
    { _id: documentId },
    {
      $set: {
        extractedText: text,
        pageCount,
        chunkCount: chunks.length,
        status: "processed",
      },
        $unset: { processingError: "" },
    },
  );
}

export async function markDocumentProcessingFailed(documentId, error) {
  const document = await Document.findByIdAndUpdate(
    documentId,
    {
      $set: {
        status: "failed",
        processingError: "Document processing failed. Please upload it again.",
      },
    },
    { new: true },
  );

  if (!document) return;

  await DocumentChunk.deleteMany({ documentId: document._id });

  if (document.sourceFileId) {
    try {
      await deleteDocumentFile(document.sourceFileId);
    } catch (cleanupError) {
      logger.error(
        {
          err: cleanupError,
          documentId: documentId.toString(),
          processingError: error.message,
        },
        "Unable to remove failed source file",
      );
    }
  }
}
