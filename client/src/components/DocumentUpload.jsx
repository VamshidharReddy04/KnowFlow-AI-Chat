import { useState } from "react";
import {
  uploadDocument,
  waitForDocumentProcessing,
} from "../services/api.js";

export default function DocumentUpload({ onUploaded }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!file) {
      setError("Please select a PDF or TXT file.");
      return;
    }

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const result = await uploadDocument(file);
      const document = await waitForDocumentProcessing(result.document.id);

      setMessage(`${document.originalName} processed successfully.`);
      setFile(null);

      event.target.reset();

      if (onUploaded) {
        onUploaded(document);
      }
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleUpload}>
      <h2>Upload a document</h2>

      <p>Supported formats: PDF and TXT. Maximum size: 10 MB.</p>

      <input
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        onChange={(event) => {
          setFile(event.target.files?.[0] || null);
          setError("");
          setMessage("");
        }}
      />

      {file && <p>Selected: {file.name}</p>}

      <button type="submit" disabled={loading || !file}>
        {loading ? "Processing..." : "Upload document"}
      </button>

      {message && <p role="status">{message}</p>}

      {error && <p role="alert">{error}</p>}
    </form>
  );
}
