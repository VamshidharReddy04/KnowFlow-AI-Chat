import { useRef, useState } from "react";
import {
  uploadDocument,
  waitForDocumentProcessing,
} from "../services/api.js";
import "./ChatInput.css";

export default function ChatInput({
  onSend,
  loading = false,
  onDocumentUploaded,
}) {
  const fileInputRef = useRef(null);

  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadedDocument, setUploadedDocument] = useState(null);
  const [error, setError] = useState("");

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];

    // Allow selecting the same file again later.
    event.target.value = "";

    if (!file) return;

    setError("");
    setUploadedDocument(null);

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["pdf", "txt"].includes(extension)) {
      setError("Only PDF and TXT files are supported.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      return;
    }

    try {
      setUploading(true);

      const result = await uploadDocument(file);
      const processedDocument = await waitForDocumentProcessing(
        result.document.id,
      );

      setUploadedDocument(processedDocument);

      if (onDocumentUploaded) {
        onDocumentUploaded(processedDocument);
      }
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || loading || uploading) return;

    onSend(trimmedMessage);
    setMessage("");
  };

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      handleSubmit(event);
    }
  };

  const removeAttachment = () => {
    setUploadedDocument(null);
    setError("");
  };

  return (
    <div className="kf-composer">
      {uploadedDocument && (
        <div className="kf-attachment">
          <div className="kf-attachment-icon">
            <span>
              {uploadedDocument.mimeType === "application/pdf" ? "PDF" : "TXT"}
            </span>
          </div>

          <div className="kf-attachment-info">
            <strong>{uploadedDocument.originalName}</strong>
            <small>Uploaded successfully</small>
          </div>

          <button
            type="button"
            className="kf-remove-attachment"
            onClick={removeAttachment}
            aria-label="Remove attachment from composer"
          >
            ×
          </button>
        </div>
      )}

      {uploading && (
        <p className="kf-upload-status" role="status">
          Uploading and processing document...
        </p>
      )}

      {error && (
        <p className="kf-upload-error" role="alert">
          {error}
        </p>
      )}

      <form className="kf-chat-input" onSubmit={handleSubmit}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          hidden
          onChange={handleFileSelect}
        />

        <button
          type="button"
          className="kf-attach-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || loading}
          aria-label="Attach a document"
          title="Attach PDF or TXT"
        >
          +
        </button>

        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            uploadedDocument
              ? "Document uploaded. Ask your question..."
              : "Ask a question..."
          }
          rows={1}
          disabled={loading}
        />

        <button
          type="submit"
          className="kf-send-button"
          disabled={!message.trim() || loading || uploading}
          aria-label="Send message"
        >
          ↑
        </button>
      </form>

      <p className="kf-input-hint">
        Enter to send · Shift + Enter for a new line
      </p>
    </div>
  );
}
