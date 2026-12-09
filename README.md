# KnowFlow

KnowFlow is an AI chat application with saved conversation history and PDF/TXT document chat. Users can select up to five processed documents and ask questions in a streamed chat. For document questions, the assistant uses retrieved passages and is prompted to cite their source labels.

## Features

- JWT-based registration and login.
- Persistent conversation history, including selected documents and inline attachments.
- Profile menu for updating the account name and password.
- Rename and delete controls for conversations and uploaded documents.
- Streaming assistant responses powered by Groq.
- Background document processing with up to four retries.
- PDF and TXT upload support (maximum 10 MB per file).
- Text extraction, overlapping chunks, and 384-dimensional embeddings.
- Hybrid keyword/semantic retrieval, query expansion, follow-up query rewriting, and MMR reranking.
- Context compression and source citations in document-grounded answers.
- Document summarization for the selected documents.
- In-process API rate limits, structured request logs, and MongoDB readiness checks.

## Technology

- **Client:** React, Vite, React Router
- **API:** Node.js, Express
- **Database and document storage:** MongoDB, Mongoose, GridFS
- **Background processing and rate limits:** In-process, single API instance
- **AI generation and optional evaluation judge:** Groq API
- **Embeddings:** Hugging Face Transformers, `onnx-community/all-MiniLM-L6-v2-ONNX`

## Requirements

For local development:

- Node.js and npm
- A running MongoDB instance (local MongoDB Community Server or MongoDB Atlas)
- A Groq API key
- Internet access the first time the embedding model is loaded

The API and web client run as separate development servers. No Redis service or Docker setup is required.

## Local development

The API connects to MongoDB at startup. Document processing runs in the API process, so a separate worker or queue service is not needed.

### Configure the server

From the project root, create the server environment file:

```powershell
Copy-Item server\.env.example server\.env
```

Open `server/.env` and set your Groq API key and a private JWT secret:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/knowflow
JWT_SECRET=replace-with-a-long-random-secret
GROQ_API_KEY=your-groq-api-key
```

Make sure MongoDB is running before you start the API. If you use MongoDB Atlas, set `MONGODB_URI` to your Atlas connection string instead.

Optional server settings:

| Variable                   | Default                                       | Purpose                                                       |
| -------------------------- | --------------------------------------------- | ------------------------------------------------------------- |
| `PORT`                     | `5000`                                        | API listening port                                            |
| `MONGODB_DB_NAME`          | URI database name                             | Explicit MongoDB database name                                |
| `JWT_EXPIRES_IN`           | `1d`                                          | Token lifetime                                                |
| `GROQ_MODEL`               | `openai/gpt-oss-20b`                          | Groq chat model                                               |
| `GROQ_TIMEOUT_MS`          | `30000`                                       | AI request timeout                                            |
| `AI_TEMPERATURE`           | `0.7`                                         | Chat generation temperature                                   |
| `AI_MAX_COMPLETION_TOKENS` | `1200`                                        | Maximum streamed response tokens                              |
| `CORS_ORIGINS`             | `http://localhost:5173,http://localhost:5174` | Comma-separated allowed browser origins                       |
| `LOG_LEVEL`                | `info`                                        | Pino log level                                                |
| `TRUST_PROXY`              | unset                                         | Trusted proxy hop count/name; set only behind a trusted proxy |

Keep actual credentials private. Do not put server secrets in the client or commit `.env` files.

### Install and start the API

In a terminal from the project root:

```powershell
cd server
npm ci
npm run dev
```

The API listens at `http://localhost:5000` by default and processes uploaded documents in the background. MongoDB must be running.

### Configure and start the client

The client uses the same-origin `/api` path. Vite proxies that path to the local API at `http://localhost:5000`. If your API is elsewhere, create `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

In a second terminal:

```powershell
cd client
npm ci
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`, then register or log in.

## Profile settings

Open the account menu in the top-right corner and select **Edit profile**.

- To change your display name, enter a name between 2 and 20 characters and select **Save name**.
- To change your password, enter your current password, then enter and confirm a new password between 8 and 128 characters.

The password is updated only after the current password is verified. Your email address cannot be changed from the profile menu.

## Document chat and processing

1. Sign in and upload one or more PDF or TXT files.
2. The upload API stores the source file in MongoDB GridFS and schedules processing in the API process.
3. Background processing extracts text, creates 500-word chunks with 75 words of overlap, generates embeddings, and stores the chunks in MongoDB.
4. The client polls document status until processing completes. Failed processing is reported in the UI.
5. Select up to five processed documents for a conversation and ask a question or summarize them.

Processing is retried up to four times with exponential backoff. If the API restarts, it resumes documents still marked queued or processing from MongoDB. Successful source files remain in GridFS alongside extracted text and chunks. PDFs must contain extractable text; scanned-image OCR is not provided. The embedding model is loaded on demand and may be downloaded the first time a document is processed or a model-backed test runs.

Document processing and rate limits run inside the API process, so run only one API instance. Rate-limit counters reset when the API restarts.

Scanned/image-only PDFs are not supported because OCR is not implemented. Upload a PDF with selectable text or a TXT file instead. This limitation is also shown beside the chat composer.

When documents are selected, KnowFlow combines keyword and vector similarity, expands selected search terms, reranks candidates for relevance and diversity, and compresses the context to fit a character budget. Follow-up questions that refer to prior turns are rewritten with the previous user question for retrieval. The assistant is instructed to cite evidence using labels such as `[Source: guide.pdf | Chunk 3]` and to admit when the selected documents do not provide an answer.

## Manage conversations and documents

- Use **Rename** or **Delete** beside a conversation in the history list.
- Use **Rename** or **Delete** beside a document in the document picker. Renaming a document must keep its `.pdf` or `.txt` extension.
- Documents still queued or processing cannot be deleted; wait until processing finishes, then delete them.
- Deleting a document removes its stored file and chunks and unlinks it from conversations. Existing chat messages remain in conversation history.

## API overview

Protected endpoints require an `Authorization: Bearer <token>` header.

| Method  | Endpoint                 | Authentication | Description                                                                                       |
| ------- | ------------------------ | -------------- | ------------------------------------------------------------------------------------------------- |
| `GET`   | `/`                      | No             | API status                                                                                        |
| `GET`   | `/api/health`            | No             | Liveness check                                                                                    |
| `GET`   | `/api/health/ready`      | No             | Readiness check for MongoDB                                                                       |
| `POST`  | `/api/auth/register`     | No             | Create an account                                                                                 |
| `POST`  | `/api/auth/login`        | No             | Log in and receive a JWT                                                                          |
| `GET`   | `/api/auth/protected`    | Yes            | Check authenticated access                                                                        |
| `PATCH` | `/api/auth/profile`      | Yes            | Update the account name                                                                           |
| `PATCH` | `/api/auth/password`     | Yes            | Change the password (requires the current password)                                               |
| `POST`  | `/api/conversations`     | Yes            | Create a conversation                                                                             |
| `GET`   | `/api/conversations`     | Yes            | List the user's conversations                                                                     |
| `GET`   | `/api/conversations/:id` | Yes            | Retrieve a conversation                                                                           |
| `PATCH` | `/api/conversations/:id` | Yes            | Rename a conversation (`{ "title": "..." }`)                                                      |
| `DELETE`| `/api/conversations/:id` | Yes            | Delete a conversation                                                                             |
| `POST`  | `/api/documents/upload`  | Yes            | Upload and start processing a PDF or TXT (`multipart/form-data`, field `document`); returns `202` |
| `GET`   | `/api/documents`         | Yes            | List the user's documents and processing status                                                   |
| `GET`   | `/api/documents/:id`     | Yes            | Retrieve a document's processing status                                                           |
| `PATCH` | `/api/documents/:id`     | Yes            | Rename a document (`{ "name": "guide.pdf" }`; keep its extension)                                 |
| `DELETE`| `/api/documents/:id`     | Yes            | Delete a processed or failed document and its stored content                                      |
| `POST`  | `/api/documents/summary` | Yes            | Summarize selected processed documents in a conversation                                          |
| `POST`  | `/api/chat`              | Yes            | Send a message and receive a server-sent event stream                                             |

Chat requests contain a `conversationId`, a `messages` array with the latest user message, and an optional `documentIds` array. The server verifies that each selected document belongs to the authenticated user and is processed before retrieval.

## Architecture

```mermaid
flowchart LR
    Browser["React + Vite client"] -->|"REST / SSE, JWT"| API["Express API<br/>single instance"]
    API --> Auth["Auth, profile, rate limits"]
    API --> Chat["Chat and RAG"]
    API --> Upload["Document processing queue<br/>in API process"]
    Auth --> Mongo[("MongoDB<br/>users and conversations")]
    Chat --> Mongo
    Upload --> GridFS[("MongoDB GridFS<br/>source files")]
    Upload --> Chunks[("MongoDB<br/>chunks and embeddings")]
    Chat --> Chunks
    Chat --> Groq["Groq API<br/>streamed responses"]
    Upload --> Model["Hugging Face<br/>local embedding model"]
```

## Demo and screenshots

- **Live demo:** Not deployed yet. Add the public URL here after deployment; do not use a local development URL as a public demo.
- **Screenshots:** Not checked into the repository yet. Add current UI screenshots under `docs/screenshots/` and link them here before sharing this README as a portfolio page.

Suggested screenshots for a portfolio: the signed-in chat with history, document upload/selection, a cited document-grounded answer, and the profile settings dialog. Do not include real user emails, document contents, access tokens, or other private information.

## Current limitations

- Password reset and email verification are not implemented.
- The visible **Log out** action clears the browser's saved JWT and user data. There is no server-side token revocation or refresh-token flow; a token remains usable until it expires.
- OCR is not implemented; scanned/image-only PDFs cannot be processed.
- Document processing and rate limiting use in-process memory. Run a single API instance; rate-limit counters reset when the API restarts.

## Deployment notes

The root `vercel.json` deploys the Vite client and Express API as Vercel services in one project. Requests to `/api/*` are routed to the API service; all other paths are routed to the client. The browser uses the same-origin `/api` path, so no client-side service binding or public API URL is needed.

Configure `MONGODB_URI`, `JWT_SECRET`, and `GROQ_API_KEY` for the server service in Vercel. Set `CORS_ORIGINS` to the exact deployed frontend origin(s), including any preview origins you use. Document processing jobs and rate-limit counters are in-process, so this application currently depends on a single API instance; Vercel's scaling behavior does not provide that guarantee. Move these to shared external services before relying on multi-instance scaling. Set `TRUST_PROXY` only to the correct trusted proxy setting.

The API applies in-memory limits of 10 registration/login requests per IP per 15 minutes, 30 chat/summary requests per authenticated user per minute, and 10 uploads per user per hour. Pino emits structured request and application logs; authorization and cookie headers are redacted. Groq requests use bounded retries and timeouts.

## Tests and checks

Run the client checks from `client/`:

```powershell
npm run lint
npm run build
```

Run the server tests from `server/`:

```powershell
npm test
```

The server test suite includes:

- Keyword/hybrid retrieval and context-compression checks.
- A versioned offline evaluation dataset measuring precision, recall, context keyword coverage, and unsupported-claim detection.
- Embedding and model-backed semantic retrieval checks.

Offline answer-faithfulness metrics use lexical proxies; they are not semantic judgments. To run the optional Groq LLM-as-judge checks on synthetic examples, set `GROQ_API_KEY`, open a terminal in `server/`, and run:

```powershell
npm run test:rag-live
```

LLM-as-judge results are probabilistic and should supplement, not replace, review of representative production conversations.

## Project structure

```text
client/
  src/
    components/       Chat, document management, upload, and profile settings, Account name and password forms, Profile settings dialog styles
    pages/            Login and registration
    services/         API, streaming, and authentication helpers
server/
  src/
    config/           Environment, MongoDB, and logging configuration
    controllers/      HTTP request handlers
    middleware/       Authentication, rate limits, and upload validation
    models/           MongoDB models
    routes/           API route definitions
    services/         AI, embeddings, retrieval, and background document processing
    tests/            Evaluation datasets and automated tests
```
