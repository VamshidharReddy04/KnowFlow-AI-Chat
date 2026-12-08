// Handles all API communication between the frontend and backend of the application
import { getToken, logout } from "./auth.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Authorization header for protected endpoints
export function getAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Plain request: used for public endpoints (health check)
async function request(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(
      `Cannot connect to the backend at ${API_URL}. Start the server with "npm run dev" in the server folder.`,
    );
  }
}

// Protected request: adds the Bearer token and handles an expired/invalid token.
async function authRequest(url, options = {}) {
  const response = await request(url, {
    ...options,
    headers: {
      ...options.headers,
      ...getAuthHeaders(),
    },
  });

  if (response.status === 401) {
    logout(); // the saved token is no longer valid
    const error = new Error("Your session has expired. Please log in again.");
    error.status = 401; // components check this to redirect to /login
    throw error;
  }

  return response;
}

async function readErrorMessage(response, fallback) {
  try {
    const errorData = await response.json();
    return errorData.message || fallback;
  } catch {
    console.error("Failed to parse error response as JSON");
    return fallback;
  }
}

function parseStreamPayload(dataLine) {
  const payload = dataLine.slice(5).replace(/^ /, "");

  try {
    return JSON.parse(payload);
  } catch {
    return payload;
  }
}

/*  Public endpoints (no token) */

// Register Page
export async function registerUser({ name, email, password }) {
  let response;
  try {
    response = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, email, password }),
    });
  } catch {
    throw new Error("Cannot connect to the server. Please try again.");
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Registration failed.");
  }
  return data;
}

// Login Page
export async function loginUser({ email, password }) {
  let response;
  try {
    response = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("Cannot connect to the server. Please try again.");
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Login failed.");
  }
  if (!data.token) {
    throw new Error("The server did not return an authentication token.");
  }
  return data;
}

// Check the server of the backend API
export const checkServer = async () => {
  const response = await request(`${API_URL}/health`);
  if (!response.ok) {
    throw new Error("Server is not running");
  }
  return response.json();
};

/* Protected endpoints (token required) */

export async function updateProfile({ name }) {
  const response = await authRequest(`${API_URL}/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to update your profile."),
    );
  }

  const data = await response.json();
  if (!data.user) {
    throw new Error("The server did not return the updated account.");
  }
  return data.user;
}

export async function changePassword({ currentPassword, newPassword }) {
  const response = await authRequest(`${API_URL}/auth/password`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to change your password."),
    );
  }

  return response.json();
}

// Create a new conversation
export const createConversation = async () => {
  const response = await authRequest(`${API_URL}/conversations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to create conversation"),
    );
  }
  const data = await response.json();
  return data.conversation;
};

export const getConversations = async () => {
  const response = await authRequest(`${API_URL}/conversations`);

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to retrieve conversations"),
    );
  }

  const data = await response.json();
  return data.conversations;
};

export const getConversation = async (conversationId) => {
  const response = await authRequest(
    `${API_URL}/conversations/${conversationId}`,
  );

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to retrieve conversation"),
    );
  }

  const data = await response.json();
  return data.conversation;
};

export async function renameConversation(conversationId, title) {
  const response = await authRequest(
    `${API_URL}/conversations/${conversationId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  );
  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to rename conversation."),
    );
  }
  return (await response.json()).conversation;
}

export async function deleteConversation(conversationId) {
  const response = await authRequest(
    `${API_URL}/conversations/${conversationId}`,
    { method: "DELETE" },
  );
  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to delete conversation."),
    );
  }
  return response.json();
}

export const getDocuments = async () => {
  const response = await authRequest(`${API_URL}/documents`);

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to retrieve documents"),
    );
  }

  const data = await response.json();
  return data.documents.map((document) => ({
    ...document,
    id: document._id,
  }));
};

export async function renameDocument(documentId, name) {
  const response = await authRequest(`${API_URL}/documents/${documentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to rename document."),
    );
  }
  const data = await response.json();
  return { ...data.document, id: data.document._id };
}

export async function deleteDocument(documentId) {
  const response = await authRequest(`${API_URL}/documents/${documentId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Unable to delete document."),
    );
  }
  return response.json();
}

export async function summarizeDocuments(conversationId, documentIds) {
  const response = await authRequest(`${API_URL}/documents/summary`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ conversationId, documentIds }),
  });

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to summarize documents"),
    );
  }

  return response.json();
}

// Send a message and receive a stream of responses
export async function sendMessage(
  conversationId,
  messages,
  onChunk,
  documentIds = [],
) {
  const response = await authRequest(`${API_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({
      conversationId,
      messages,
      documentIds,
    }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "Failed to send message"));
  }

  if (!response.body) {
    throw new Error("Streaming is not supported by this response");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split(/\r?\n\r?\n/);
      buffer = chunks.pop() || "";

      for (const chunk of chunks) {
        const eventLine = chunk
          .split(/\r?\n/)
          .find((line) => line.startsWith("event:"));
        const dataLine = chunk
          .split(/\r?\n/)
          .find((line) => line.startsWith("data:"));

        if (!dataLine) {
          continue;
        }

        const payload = parseStreamPayload(dataLine);
        if (eventLine === "event: error") {
          throw new Error(
            typeof payload === "object" && payload?.message
              ? payload.message
              : "The assistant response was interrupted.",
          );
        }
        if (!payload || payload === "[DONE]") {
          continue;
        }

        onChunk(payload);
      }
    }

    const finalChunk = buffer.replace(/^\s+/, "");
    if (finalChunk) {
      const eventLine = finalChunk
        .split(/\r?\n/)
        .find((line) => line.startsWith("event:"));
      const dataLine = finalChunk
        .split(/\r?\n/)
        .find((line) => line.startsWith("data:"));
      if (!dataLine) return;
      const payload = parseStreamPayload(dataLine);
      if (eventLine === "event: error") {
        throw new Error(
          typeof payload === "object" && payload?.message
            ? payload.message
            : "The assistant response was interrupted.",
        );
      }
      if (payload && payload !== "[DONE]") {
        onChunk(payload);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// Get all documents for the authenticated user
export async function uploadDocument(file) {
  const formData = new FormData();

  formData.append("document", file);

  const response = await authRequest(`${API_URL}/documents/upload`, {
    method: "POST",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Document upload failed.");
  }

  return data;
}

export async function getDocumentStatus(documentId) {
  const response = await authRequest(`${API_URL}/documents/${documentId}`);

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, "Failed to retrieve document status"),
    );
  }

  const data = await response.json();
  return { ...data.document, id: data.document._id };
}

export async function waitForDocumentProcessing(
  documentId,
  { intervalMs = 1000, timeoutMs = 5 * 60 * 1000 } = {},
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const document = await getDocumentStatus(documentId);

    if (document.status === "processed") return document;
    if (document.status === "failed") {
      throw new Error(
        document.processingError || "Document processing failed.",
      );
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(
    "Document processing is taking longer than expected. It may still finish in the background.",
  );
}
