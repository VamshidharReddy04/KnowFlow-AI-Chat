import Conversation from "../models/conversation.js";
import mongoose from "mongoose";

// Create a conversation for a user
export async function createConversation(userId) {
  const conversation = await Conversation.create({
    user: userId,
    title: "New Conversation",
    messages: [],
  });
  return conversation;
}

// Retrieve one conversation by its ID
export async function getConversations(userId) {
  return Conversation.find({
    user: userId,
  }).sort({ updatedAt: -1 });
}

// Retrieve one conversation by its ID
export async function getConversation(conversationId, userId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    return null;
  }
  return Conversation.findOne({
    _id: conversationId,
    user: userId,
  });
}

// Add a message only to a specific conversation
export async function addMessage(
  conversationId,
  userId,
  role,
  content,
  attachments = [],
) {
  const conversation = await getConversation(conversationId, userId);
  if (!conversation) {
    return null; // Return null if the conversation is not found
  }
  const firstUserMessage = conversation.messages.find(
    (message) => message.role === "user",
  );
  const safeAttachments = Array.isArray(attachments) ? attachments : [];
  conversation.messages.push({
    role,
    content,
    attachment: safeAttachments[0] || null,
    attachments: safeAttachments,
  });
  if (role === "user" && conversation.title === "New Conversation") {
    conversation.title =
      (firstUserMessage?.content || content).trim().slice(0, 60) ||
      "New Conversation";
  }
  await conversation.save();
  return conversation;
}
