import mongoose from "mongoose";
import { GridFSBucket } from "mongodb";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { logger } from "../config/logger.js";

function getBucket() {
  if (!mongoose.connection.db) {
    throw new Error("MongoDB must be connected before accessing document files.");
  }

  return new GridFSBucket(mongoose.connection.db, {
    bucketName: "documentFiles",
  });
}

export async function storeDocumentFile(file, documentId) {
  const bucket = getBucket();
  const uploadStream = bucket.openUploadStream(
    `${documentId}-${file.originalname}`,
    {
      metadata: {
        documentId: documentId.toString(),
        originalName: file.originalname,
        mimeType: file.mimetype,
      },
    },
  );

  try {
    await pipeline(Readable.from([file.buffer]), uploadStream);
  } catch (error) {
    try {
      await uploadStream.abort();
    } catch (abortError) {
      logger.error({ err: abortError }, "Unable to abort incomplete file upload");
    }
    throw error;
  }

  return uploadStream.id;
}

export async function readDocumentFile(fileId) {
  const bucket = getBucket();
  const chunks = [];

  for await (const chunk of bucket.openDownloadStream(
    new mongoose.Types.ObjectId(fileId),
  )) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

export async function deleteDocumentFile(fileId) {
  if (!fileId) return;

  await getBucket().delete(new mongoose.Types.ObjectId(fileId));
}
