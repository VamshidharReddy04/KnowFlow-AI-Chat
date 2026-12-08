import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  sendMessage,
  checkServer,
  createConversation,
  deleteConversation,
  deleteDocument,
  getDocuments,
  getConversation,
  getConversations,
  renameConversation,
  renameDocument,
  summarizeDocuments,
  uploadDocument,
  waitForDocumentProcessing,
} from "../services/api.js";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LogoMark } from "./AuthParts.jsx";
import { getUser, logout, saveUser } from "../services/auth.js";
import ProfileSettings from "./ProfileSettings.jsx";
import "./chat.css";

const SUGGESTIONS = [
  "Explain how JWT authentication works",
  "Give me a 4-week plan to learn React",
  "SQL vs MongoDB: when should I use each?",
  "Quiz me on JavaScript closures",
];

const STATUS_LABEL = {
  checking: "Connecting",
  online: "Connected",
  offline: "Offline",
};

function getConversationTitle(conversation) {
  if (conversation.title && conversation.title !== "New Conversation") {
    return conversation.title;
  }

  return (
    conversation.messages?.find((item) => item.role === "user")?.content ||
    "New chat"
  );
}

/* Small inline icons  */
function Icon({ children }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const SendIcon = () => (
  <Icon>
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </Icon>
);
const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);
const CloseIcon = () => (
  <Icon>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);
const LogoutIcon = () => (
  <Icon>
    <path d="M9 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H9" />
    <path d="M16 8l4 4-4 4M20 12H9.5" />
  </Icon>
);

function ChatMassage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const [status, setStatus] = useState("checking"); // checking | online | offline
  const [statusText, setStatusText] = useState("Checking server...");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const navigate = useNavigate();
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const profileMenuRef = useRef(null);
  const profileTriggerRef = useRef(null);
  const mobileHistoryTriggerRef = useRef(null);
  const mobileHistoryCloseRef = useRef(null);
  const didInit = useRef(false);
  const [user, setUser] = useState(() => getUser());
  const userName =
    typeof user?.name === "string" && user.name.trim()
      ? user.name.trim()
      : "KnowFlow user";
  const userEmail = typeof user?.email === "string" ? user.email.trim() : "";
  const profileInitial = userName.charAt(0).toUpperCase();

  const fileInputRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState([]);
  const [uploadError, setUploadError] = useState("");
  const [summaryError, setSummaryError] = useState("");

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        profileTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!mobileHistoryOpen) return undefined;

    mobileHistoryCloseRef.current?.focus();

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setMobileHistoryOpen(false);
        mobileHistoryTriggerRef.current?.focus();
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileHistoryOpen]);

  /*  Connect to the server and start a conversation  */
  const initializeChat = useCallback(
    async (startFresh = false) => {
      setStatus("checking");
      setStatusText("Checking server...");
      setConversationId(null);
      setMessages([]);

      try {
        const serverData = await checkServer();
        setStatusText(serverData?.message || "Server is running");
        let savedConversations = [];

        try {
          setDocuments(await getDocuments());
        } catch (error) {
          if (error.status === 401) throw error;
          console.error("Document list loading error:", error);
          setUploadError(error.message || "Unable to load documents.");
        }

        if (!startFresh) {
          savedConversations = await getConversations();
          setConversations(savedConversations);
        }

        const conversation = startFresh
          ? await createConversation()
          : savedConversations[0] || (await createConversation());

        if (startFresh || savedConversations.length === 0) {
          setConversations((current) => [conversation, ...current]);
        }

        if (!startFresh && savedConversations.length > 0) {
          const latestConversation = await getConversation(conversation._id);
          setMessages(latestConversation.messages || []);
          setSelectedDocumentIds(
            (latestConversation.documentIds || []).map((id) => id.toString()),
          );
        } else {
          setSelectedDocumentIds([]);
        }

        setConversationId(conversation._id);
        setStatus("online");
        setHistoryError("");
      } catch (error) {
        // Token missing, expired or rejected by the backend
        if (error.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        console.error("Chat initialization error:", error);
        setStatus("offline");
        setStatusText(error.message || "Server is not running");
        setHistoryError(error.message || "Unable to load chat history.");
      }
    },
    [navigate],
  );

  // Run once on mount. The ref stops React StrictMode from creating
  // two conversations in development.
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    initializeChat();
  }, [initializeChat]);

  // Keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // Grow the textarea with its content
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [message]);

  async function handleDocumentSelect(event) {
    const files = Array.from(event.target.files || []);

    // Allow selecting the same file again.
    event.target.value = "";

    if (!files.length) return;

    setUploadError("");
    if (selectedDocumentIds.length + files.length > 5) {
      setUploadError("A conversation can use up to 5 documents.");
      return;
    }

    try {
      setUploading(true);

      for (const file of files) {
        const extension = file.name.split(".").pop().toLowerCase();
        if (!["pdf", "txt"].includes(extension)) {
          throw new Error("Only PDF and TXT files are supported.");
        }
        if (file.size > 10 * 1024 * 1024) {
          throw new Error(`${file.name} exceeds the 10 MB file size limit.`);
        }

        const result = await uploadDocument(file);
        const processedDocument = await waitForDocumentProcessing(
          result.document.id,
        );

        setDocuments((current) => [
          processedDocument,
          ...current.filter((item) => item.id !== processedDocument.id),
        ]);
        setSelectedDocumentIds((current) => [
          ...new Set([...current, processedDocument.id]),
        ]);
      }
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      console.error("Document upload error:", error);
      setUploadError(error.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function toggleDocument(documentId) {
    setSelectedDocumentIds((current) => {
      if (current.includes(documentId)) {
        return current.filter((id) => id !== documentId);
      }
      if (current.length >= 5) {
        setUploadError("A conversation can use up to 5 documents.");
        return current;
      }
      setUploadError("");
      return [...current, documentId];
    });
  }

  async function handleRenameDocument(document) {
    const name = window.prompt(
      "Rename document. Keep the current file extension.",
      document.originalName,
    );
    if (
      name === null ||
      !name.trim() ||
      name.trim() === document.originalName
    ) {
      return;
    }

    try {
      const updatedDocument = await renameDocument(document.id, name.trim());
      setDocuments((current) =>
        current.map((item) =>
          item.id === document.id
            ? { ...item, originalName: updatedDocument.originalName }
            : item,
        ),
      );
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setUploadError(error.message || "Unable to rename document.");
    }
  }

  async function handleDeleteDocument(document) {
    if (
      !window.confirm(
        `Delete "${document.originalName}" and its stored content? This cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await deleteDocument(document.id);
      setDocuments((current) =>
        current.filter((item) => item.id !== document.id),
      );
      setSelectedDocumentIds((current) =>
        current.filter((id) => id !== document.id),
      );
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setUploadError(error.message || "Unable to delete document.");
    }
  }

  async function summarizeSelectedDocuments() {
    if (!conversationId || selectedDocumentIds.length === 0 || loading) return;

    setLoading(true);
    setSummaryError("");
    try {
      await summarizeDocuments(conversationId, selectedDocumentIds);
      const [conversation, updatedConversations] = await Promise.all([
        getConversation(conversationId),
        getConversations(),
      ]);
      setMessages(conversation.messages || []);
      setConversations(updatedConversations);
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setSummaryError(error.message || "Unable to summarize documents.");
    } finally {
      setLoading(false);
    }
  }

  /* Sending */
  async function sendText(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    if (!conversationId) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            "I'm not connected yet. Use Retry connection, then send again.",
          isError: true,
        },
      ]);
      return;
    }

    const attachedDocuments = documents.filter((document) =>
      selectedDocumentIds.includes(document.id),
    );
    const userMessage = {
      role: "user",
      content: trimmed,
      attachments: attachedDocuments.map((document) => ({
        originalName: document.originalName,
        mimeType: document.mimeType,
      })),
    };

    // Only real conversation turns go to the backend: no error notices,
    // no empty placeholders, no UI-only fields.
    const history = [...messages, userMessage]
      .filter((item) => !item.isError && item.content)
      .map(({ role, content }) => ({ role, content }));

    setMessages((current) => [
      ...current,
      userMessage,
      { role: "assistant", content: "" },
    ]);
    setMessage("");
    setLoading(true);

    try {
      await sendMessage(
        conversationId,
        history,
        (chunk) => {
          setMessages((current) => {
            const updated = [...current];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = {
              ...last,
              content: last.content + chunk,
            };
            return updated;
          });
        },
        selectedDocumentIds,
      );
      try {
        const updatedConversations = await getConversations();
        setConversations(updatedConversations);
      } catch (error) {
        if (error.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        console.error("Chat history refresh error:", error);
        setHistoryError(error.message || "Unable to refresh chat history.");
      }
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      console.error(error);
      setMessages((current) => {
        const updated = [...current];
        const last = updated[updated.length - 1];
        // Keep whatever already streamed; otherwise show the error
        updated[updated.length - 1] = last.content
          ? { ...last, interrupted: true, errorMessage: error.message }
          : {
              role: "assistant",
              content: error.message || "Something went wrong. Try again.",
              isError: true,
            };
        return updated;
      });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendText(message);
  }

  // Enter sends, Shift+Enter adds a new line
  function handleKeyDown(event) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      sendText(message);
    }
  }

  function startNewChat() {
    setMobileHistoryOpen(false);
    if (loading) return;
    setMessage("");
    setSelectedDocumentIds([]);
    setHistoryError("");
    initializeChat(true);
  }

  async function handleRenameConversation(conversation) {
    const currentTitle = getConversationTitle(conversation);
    const title = window.prompt("Rename conversation", currentTitle);
    if (title === null || !title.trim() || title.trim() === currentTitle)
      return;

    try {
      const updatedConversation = await renameConversation(
        conversation._id,
        title.trim(),
      );
      setConversations((current) =>
        current.map((item) =>
          item._id === conversation._id
            ? { ...item, title: updatedConversation.title }
            : item,
        ),
      );
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setHistoryError(error.message || "Unable to rename conversation.");
    }
  }

  async function handleDeleteConversation(conversation) {
    if (
      !window.confirm(
        `Delete "${getConversationTitle(conversation)}"? This cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await deleteConversation(conversation._id);
      const remaining = conversations.filter(
        (item) => item._id !== conversation._id,
      );
      setConversations(remaining);

      if (conversation._id === conversationId) {
        if (remaining.length) {
          await openConversation(remaining[0]._id);
        } else {
          startNewChat();
        }
      }
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setHistoryError(error.message || "Unable to delete conversation.");
    }
  }

  async function openConversation(id) {
    setMobileHistoryOpen(false);
    if (loading || id === conversationId) return;

    setLoading(true);
    setHistoryError("");

    try {
      const conversation = await getConversation(id);
      setConversationId(conversation._id);
      setMessages(conversation.messages || []);
      setSelectedDocumentIds(
        (conversation.documentIds || []).map((documentId) =>
          documentId.toString(),
        ),
      );
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      console.error("Conversation loading error:", error);
      setHistoryError(error.message || "Unable to load this conversation.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  function handleProfileUpdated(updatedUser) {
    saveUser(updatedUser);
    setUser(updatedUser);
  }

  function closeMobileHistory() {
    setMobileHistoryOpen(false);
    mobileHistoryTriggerRef.current?.focus();
  }

  const canSend =
    status === "online" && !loading && !uploading && message.trim().length > 0;

  return (
    <div className="chat-page">
      {mobileHistoryOpen && (
        <button
          type="button"
          className="chat-sidebar-backdrop"
          onClick={closeMobileHistory}
          aria-label="Close chat history"
        />
      )}

      <aside
        id="chat-history-sidebar"
        className={`chat-sidebar${mobileHistoryOpen ? " is-open" : ""}`}
        aria-label="Chat history"
      >
        <div className="chat-sidebar-top">
          <div className="chat-brand">
            <LogoMark />
            <span className="chat-brand-name">KnowFlow</span>
          </div>
          <button
            ref={mobileHistoryCloseRef}
            type="button"
            className="chat-btn chat-btn--icon chat-history-close"
            onClick={closeMobileHistory}
            aria-label="Close chat history"
          >
            <CloseIcon />
          </button>
        </div>

        <button
          type="button"
          className="chat-btn chat-new-chat"
          onClick={startNewChat}
          disabled={loading || status === "checking"}
        >
          <PlusIcon />
          <span>New chat</span>
        </button>

        <div className="chat-history">
          <h2>History</h2>
          {historyError && (
            <p className="chat-history-error" role="alert">
              {historyError}
            </p>
          )}
          {conversations.length === 0 && !historyError ? (
            <p className="chat-history-empty">Your chats will appear here.</p>
          ) : (
            <nav className="chat-history-list" aria-label="Previous chats">
              {conversations.map((conversation) => {
                const title = getConversationTitle(conversation);
                return (
                  <div
                    key={conversation._id}
                    className={`chat-history-row${
                      conversation._id === conversationId ? " is-active" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="chat-history-item"
                      onClick={() => openConversation(conversation._id)}
                      disabled={loading}
                      title={title}
                    >
                      {title}
                    </button>
                    <div className="chat-history-actions">
                      <button
                        type="button"
                        onClick={() => handleRenameConversation(conversation)}
                        disabled={loading}
                        aria-label={`Rename ${title}`}
                        title="Rename conversation"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(conversation)}
                        disabled={loading}
                        aria-label={`Delete ${title}`}
                        title="Delete conversation"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </nav>
          )}
        </div>
      </aside>

      <section className="chat-workspace">
        {/*  Header  */}
        <header className="chat-header">
          <button
            ref={mobileHistoryTriggerRef}
            type="button"
            className="chat-btn chat-btn--icon chat-history-toggle"
            onClick={() => setMobileHistoryOpen(true)}
            aria-label="Open chat history"
            aria-expanded={mobileHistoryOpen}
            aria-controls="chat-history-sidebar"
            tabIndex={mobileHistoryOpen ? -1 : 0}
            title="Chat history"
          >
            <MenuIcon />
          </button>

          <div className="chat-header-actions">
            <span
              className="chat-status"
              data-state={status}
              title={statusText}
            >
              <span className="chat-dot" aria-hidden="true" />
              {STATUS_LABEL[status]}
            </span>

            {/* Account details and actions are grouped in the profile menu. */}
            <div className="chat-profile" ref={profileMenuRef}>
              <button
                ref={profileTriggerRef}
                type="button"
                className="chat-profile-trigger"
                aria-expanded={profileMenuOpen}
                aria-controls="chat-profile-menu"
                aria-label={
                  profileMenuOpen
                    ? "Close profile menu"
                    : `Open profile menu for ${userName}`
                }
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <span className="chat-profile-avatar" aria-hidden="true">
                  {profileInitial}
                </span>
                <span className="chat-user">{userName}</span>
                <svg
                  className="chat-profile-chevron"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m7 10 5 5 5-5" />
                </svg>
              </button>

              {profileMenuOpen && (
                <div
                  className="chat-profile-popover"
                  id="chat-profile-menu"
                  aria-label="Profile"
                >
                  <div className="chat-profile-details">
                    <span className="chat-profile-avatar" aria-hidden="true">
                      {profileInitial}
                    </span>
                    <div className="chat-profile-identity">
                      <strong>{userName}</strong>
                      {userEmail && <span>{userEmail}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="chat-profile-edit"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setProfileSettingsOpen(true);
                    }}
                  >
                    Edit profile
                  </button>
                  <div className="chat-profile-divider" />
                  <button
                    type="button"
                    className="chat-profile-logout"
                    onClick={handleLogout}
                  >
                    <LogoutIcon />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/*  Conversation  */}
        <main className="chat-scroll">
          <div
            className="chat-thread"
            role="log"
            aria-label="Conversation"
            aria-busy={loading}
          >
            {messages.length === 0 ? (
              <div className="chat-empty">
                <LogoMark />
                <h1>What do you want to learn today?</h1>
                <p>Ask anything and get a step-by-step explanation.</p>
                <div className="chat-suggestions">
                  {SUGGESTIONS.map((text) => (
                    <button
                      key={text}
                      type="button"
                      className="chat-chip"
                      onClick={() => sendText(text)}
                      disabled={status !== "online" || loading}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((item, index) => {
                const isUser = item.role === "user";
                const isLast = index === messages.length - 1;
                const waiting = loading && isLast && !isUser && !item.content;
                const attachments =
                  item.attachments?.length > 0
                    ? item.attachments
                    : item.attachment
                      ? [item.attachment]
                      : [];

                return (
                  <article
                    key={index}
                    className={`chat-msg chat-msg--${item.role}${
                      item.isError ? " is-error" : ""
                    }`}
                  >
                    {!isUser && (
                      <span className="chat-avatar">
                        <LogoMark />
                      </span>
                    )}
                    <div className="chat-bubble">
                      {waiting ? (
                        <span
                          className="chat-typing"
                          role="status"
                          aria-label="Assistant is thinking"
                        >
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : isUser ? (
                        <>
                          {attachments.map((attachment) => (
                            <div
                              className="chat-message-attachment"
                              key={
                                attachment.documentId || attachment.originalName
                              }
                            >
                              <span className="chat-message-attachment-icon">
                                {attachment.mimeType === "application/pdf"
                                  ? "PDF"
                                  : "TXT"}
                              </span>
                              <span
                                className="chat-message-attachment-name"
                                title={attachment.originalName}
                              >
                                {attachment.originalName}
                              </span>
                            </div>
                          ))}
                          <p className="chat-message-text">{item.content}</p>
                        </>
                      ) : (
                        <div className="chat-markdown">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {item.content || ""}
                          </ReactMarkdown>
                        </div>
                      )}

                      {item.interrupted && (
                        <small className="chat-note">
                          Response interrupted. {item.errorMessage}
                        </small>
                      )}
                    </div>
                  </article>
                );
              })
            )}
            <div ref={endRef} />
          </div>
        </main>

        {/* Composer */}
        <footer className="chat-composer">
          {/* Scanned PDFs cannot be read because OCR is not implemented. */}
          <p className="chat-upload-note">
            Upload PDF or TXT files up to 10 MB.
          </p>

          {status === "offline" && (
            <div className="chat-banner" role="alert">
              <span>Can't reach the server.</span>
              <button type="button" onClick={() => initializeChat()}>
                Retry connection
              </button>
            </div>
          )}

          <details className="chat-document-picker">
            <summary>
              Documents ({selectedDocumentIds.length}/5 selected)
            </summary>
            <div className="chat-document-list">
              {documents.length === 0 ? (
                <p>No uploaded documents yet.</p>
              ) : (
                documents.map((document) => {
                  const isSelected = selectedDocumentIds.includes(document.id);
                  return (
                    <div className="chat-document-row" key={document.id}>
                      <label
                        className="chat-document-option"
                        title={document.originalName}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={
                            document.status !== "processed" ||
                            (!isSelected && selectedDocumentIds.length >= 5)
                          }
                          onChange={() => toggleDocument(document.id)}
                        />
                        <span className="chat-document-name">
                          {document.originalName}
                        </span>
                        <small>{document.status}</small>
                      </label>
                      <div className="chat-document-actions">
                        <button
                          type="button"
                          onClick={() => handleRenameDocument(document)}
                          aria-label={`Rename ${document.originalName}`}
                          title="Rename document"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(document)}
                          aria-label={`Delete ${document.originalName}`}
                          title="Delete document"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </details>

          {selectedDocumentIds.length > 0 && (
            <div className="chat-selected-documents">
              {documents
                .filter((document) => selectedDocumentIds.includes(document.id))
                .map((document) => (
                  <div className="chat-attachment" key={document.id}>
                    <div className="chat-attachment-icon">
                      {document.mimeType === "application/pdf" ? "PDF" : "TXT"}
                    </div>
                    <div className="chat-attachment-info">
                      <strong>{document.originalName}</strong>
                      <small>Included in this conversation</small>
                    </div>
                    <button
                      type="button"
                      className="chat-attachment-remove"
                      onClick={() => toggleDocument(document.id)}
                      aria-label={`Remove ${document.originalName}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              <button
                type="button"
                className="chat-summary-button"
                onClick={summarizeSelectedDocuments}
                disabled={loading || status !== "online"}
              >
                Summarize selected
              </button>
            </div>
          )}

          {uploading && (
            <p className="chat-upload-status" role="status">
              Uploading and processing document...
            </p>
          )}

          {uploadError && (
            <p className="chat-upload-error" role="alert">
              {uploadError}
            </p>
          )}
          {summaryError && (
            <p className="chat-upload-error" role="alert">
              {summaryError}
            </p>
          )}

          <form className="chat-form" onSubmit={handleSubmit}>
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              multiple
              hidden
              onChange={handleDocumentSelect}
            />

            {/* Attachment button */}
            <button
              type="button"
              className="chat-attach"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || loading}
              aria-label="Attach document"
              title="Upload PDF or TXT"
            >
              <PlusIcon />
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                selectedDocumentIds.length
                  ? "Ask a question about your selected documents..."
                  : "Ask a question..."
              }
              aria-label="Your message"
              autoFocus
            />

            <button
              type="submit"
              className="chat-send"
              disabled={!canSend || uploading}
              aria-label={loading ? "Waiting for response" : "Send message"}
            >
              {loading ? (
                <span className="chat-spinner" aria-hidden="true" />
              ) : (
                <SendIcon />
              )}
            </button>
          </form>

          <p className="chat-hint">Enter to send, Shift+Enter for a new line</p>
        </footer>
      </section>
      {/* Keep the settings dialog mounted outside the menu popover. */}
      {profileSettingsOpen && (
        <ProfileSettings
          user={user}
          onClose={() => setProfileSettingsOpen(false)}
          onProfileUpdated={handleProfileUpdated}
        />
      )}
    </div>
  );
}

export default ChatMassage;
