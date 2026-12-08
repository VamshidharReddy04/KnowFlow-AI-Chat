import { PDFParse } from "pdf-parse";

export async function extractDocumentText(file) {
  if (!file || !file.buffer) {
    throw new Error("No file was provided.");
  }

  const extension = file.originalname.split(".").pop().toLowerCase();

  // TXT extraction
  if (extension === "txt") {
    const text = file.buffer.toString("utf-8").trim();

    if (!text) {
      throw new Error("The text file is empty.");
    }

    return {
      text,
      pageCount: null,
    };
  }

  // PDF extraction
  if (extension === "pdf") {
    const parser = new PDFParse({
      data: file.buffer,
    });

    try {
      const result = await parser.getText();

      const text = result.text?.trim();

      if (!text) {
        throw new Error("No readable text was found in this PDF.");
      }

      return {
        text,
        pageCount: result.total,
      };
    } finally {
      await parser.destroy();
    }
  }

  throw new Error("Unsupported document format.");
}
