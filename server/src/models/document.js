import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    originalName: {
      type: String,
      required: true,
      trim: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    size: {
      type: Number,
      required: true,
    },

    extractedText: {
      type: String,
      default: "",
    },

    pageCount: {
      type: Number,
      default: null,
    },

    chunkCount: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["queued", "processing", "processed", "failed"],
      default: "queued",
    },

    sourceFileId: {
      type: mongoose.Schema.Types.ObjectId,
    },

    processingError: {
      type: String,
    },
  },
  { timestamps: true },
);

const Document = mongoose.model("Document", documentSchema);

export default Document;
