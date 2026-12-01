import mongoose from "mongoose";
import Answer from "../models/Answer.js";
import AnswerComment from "../models/AnswerComment.js";
import createNotification from "../utils/CreateNotification.js";

const authorFields =
  "name username avatar color university faculty department";

// GET /api/questions/answers/:answerId/comments
export async function getAnswerComments(req, res) {
  try {
    const { answerId } = req.params;

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    const answerExists = await Answer.exists({
      _id: answerId,
    });

    if (!answerExists) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

    const comments = await AnswerComment.find({
      answer: answerId,
    })
      .populate("author", authorFields)
      .sort({ createdAt: 1 })
      .lean();

    return res.json({
      comments,
      count: comments.length,
    });
  } catch (error) {
    console.error("Get answer comments error:", error);

    return res.status(500).json({
      message: "Failed to retrieve comments",
    });
  }
}

// POST /api/questions/answers/:answerId/comments
export async function createAnswerComment(req, res) {
  try {
    const { answerId } = req.params;

    const body =
      typeof req.body.body === "string"
        ? req.body.body.trim()
        : "";

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    if (!body) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    if (body.length > 2000) {
      return res.status(400).json({
        message: "Comment cannot exceed 2000 characters",
      });
    }

const answer = await Answer.findById(answerId).select(
  "_id question author"
);

    if (!answer) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

    const comment = await AnswerComment.create({
      answer: answer._id,
      question: answer.question,
      author: req.user.userId,
      body,
    });

    await comment.populate("author", authorFields);
    await createNotification({
          io: req.app.get("io"),
  recipient: answer.author,
  sender: req.user.userId,
  type: "answer_comment",
  entityType: "comment",
  entityId: comment._id,
  message: "commented on your answer",
  link: `/questions/${answer.question}`,
});

    return res.status(201).json({
      message: "Comment posted successfully",
      comment,
    });
  } catch (error) {
    console.error("Create answer comment error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Failed to post comment",
    });
  }
}

// DELETE /api/questions/answers/comments/:commentId
export async function deleteAnswerComment(req, res) {
  try {
    const { commentId } = req.params;

    if (!mongoose.isValidObjectId(commentId)) {
      return res.status(400).json({
        message: "Invalid comment ID",
      });
    }

    const comment = await AnswerComment.findById(commentId);

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    if (String(comment.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot delete this comment",
      });
    }

    await comment.deleteOne();

    return res.json({
      message: "Comment deleted successfully",
    });
  } catch (error) {
    console.error("Delete answer comment error:", error);

    return res.status(500).json({
      message: "Failed to delete comment",
    });
  }
}