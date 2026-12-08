const DefaultMaxMessages = 10;

export function buildConversationContext(
  messages,
  maxMessages = DefaultMaxMessages,
) {
  // Validate the input messages
  if (!Array.isArray(messages)) {
    return [];
  }

  // Keep only supported conversation messages roles.
  const validMessages = messages.filter((message) => {
    return (
      message !== null &&
      typeof message === "object" &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string" &&
      message.content.trim().length > 0
    );
  });

  //   Select the most recent message
  const safeLimit = Math.max(
    1,
    Math.floor(Number(maxMessages) || DefaultMaxMessages),
  );

  // Preserve the order pf the most recent messages, but limit the number of messages to the safe limit.
  return validMessages.slice(-safeLimit).map((message) => ({
    role: message.role,
    content: message.content,
  }));
}
