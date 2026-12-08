import mongoose from "mongoose";
import Conversation from "../models/conversation.js";
import { logger } from "../config/logger.js";
import {
  createConversation as createConversationService,
  getConversations as getConversationsService,
  getConversation as getConversationService,
} from "../services/conversationServices.js";

export async function createConversation(req, res) {
  try {
    const conversation = await createConversationService(req.user.id);

    return res.status(201).json({
      success: true,
      conversation,
    });
  } catch (error) {
    logger.error({ err: error, requestId: req.id }, "Conversation creation failed");

    return res.status(500).json({
      success: false,
      message: "Error creating conversation",
    });
  }
}

export async function getConversations(req, res) {
  try {
    const conversations = await getConversationsService(req.user.id);

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    logger.error({ err: error, requestId: req.id }, "Conversation list retrieval failed");

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve conversations",
    });
  }
}

export async function getConversation(req, res) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID",
    });
  }

  try {
    const conversation = await getConversationService(id, req.user.id);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    return res.json({
      success: true,
      conversation,
    });
  } catch (error) {
    logger.error({ err: error, requestId: req.id }, "Conversation retrieval failed");

    return res.status(500).json({
      success: false,
      message: "Error getting conversation",
    });
  }
}

export async function renameConversation(req, res) {
  const { id } = req.params;
  const title = req.body?.title;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID.",
    });
  }
  if (typeof title !== "string" || !title.trim() || title.trim().length > 80) {
    return res.status(400).json({
      success: false,
      message: "Conversation title must be between 1 and 80 characters.",
    });
  }

  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: id, user: req.user.id },
      { $set: { title: title.trim() } },
      { new: true, runValidators: true },
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({ success: true, conversation });
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id },
      "Conversation rename failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to rename conversation.",
    });
  }
}

export async function deleteConversation(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID.",
    });
  }

  try {
    const conversation = await Conversation.findOneAndDelete({
      _id: id,
      user: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation deleted.",
    });
  } catch (error) {
    logger.error(
      { err: error, requestId: req.id },
      "Conversation deletion failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to delete conversation.",
    });
  }
}
