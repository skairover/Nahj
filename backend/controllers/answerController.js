import mongoose from "mongoose";
import Answer from "../models/Answer.js";
import Question from "../models/Question.js";
import AnswerComment from "../models/AnswerComment.js";
import createNotification from "../utils/CreateNotification.js";


const authorFields =
  "name username avatar color university faculty department";

function formatAnswer(answer, userId) {
  const { likes = [], ...answerData } = answer;

  return {
    ...answerData,
    upvotesCount: likes.length,
    isUpvoted: likes.some(
      (id) => String(id) === String(userId)
    ),
  };
}

// GET /api/questions/:questionId/answers
export async function getAnswers(req, res) {
  try {
    const { questionId } = req.params;

    if (!mongoose.isValidObjectId(questionId)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    const questionExists = await Question.exists({
      _id: questionId,
    });

    if (!questionExists) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const answers = await Answer.find({ question: questionId })
      .populate("author", authorFields)
      .sort({ createdAt: 1 })
      .lean();

      const commentCounts = await AnswerComment.aggregate([
  {
    $match: {
      answer: {
        $in: answers.map((answer) => answer._id),
      },
    },
  },
  {
    $group: {
      _id: "$answer",
      count: { $sum: 1 },
    },
  },
]);

const commentCountMap = new Map(
  commentCounts.map((item) => [
    String(item._id),
    item.count,
  ])
);

return res.json({
  answers: answers.map((answer) => ({
    ...formatAnswer(answer, req.user.userId),
    commentsCount:
      commentCountMap.get(String(answer._id)) || 0,
  })),
});
  } catch (error) {
    console.error("Get answers error:", error);

    return res.status(500).json({
      message: "Failed to retrieve answers",
    });
  }
}

// POST /api/questions/:questionId/answers
export async function createAnswer(req, res) {
  try {
    const { questionId } = req.params;
    const body =
      typeof req.body.body === "string"
        ? req.body.body.trim()
        : "";

    if (!mongoose.isValidObjectId(questionId)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    if (!body) {
      return res.status(400).json({
        message: "Answer cannot be empty",
      });
    }

    if (body.length > 5000) {
      return res.status(400).json({
        message: "Answer cannot exceed 5000 characters",
      });
    }

const question = await Question.findById(questionId).select("_id author");
    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const answer = await Answer.create({
      question: questionId,
      body,
      author: req.user.userId,
    });

    await answer.populate("author", authorFields);
    await createNotification({
          io: req.app.get("io"),
  recipient: question.author,
  sender: req.user.userId,
  type: "question_answer",
  entityType: "answer",
  entityId: answer._id,
  message: "answered your question",
  link: `/questions/${questionId}`,
});

    return res.status(201).json({
      message: "Answer posted successfully",
      answer: formatAnswer(
        answer.toObject(),
        req.user.userId
      ),
    });
  } catch (error) {
    console.error("Create answer error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Failed to post answer",
    });
  }
}

export async function likeAnswer(req, res) {
  try {
    const { answerId } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    let answer = await Answer.findOneAndUpdate(
      {
        _id: answerId,
        likes: { $ne: userId },
      },
      {
        $addToSet: {
          likes: userId,
        },
      },
      { returnDocument: "after" }
    ).select("likes author question");

    const newlyLiked = Boolean(answer);

    if (!answer) {
      answer = await Answer.findById(answerId).select(
        "likes author question"
      );
    }

    if (!answer) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

    if (newlyLiked) {
      await createNotification({
          io: req.app.get("io"),
        recipient: answer.author,
        sender: userId,
        type: "answer_like",
        entityType: "answer",
        entityId: answer._id,
        message: "upvoted your answer",
        link: `/questions/${answer.question}`,
      });
    }

    return res.json({
      message: "Answer upvoted successfully",
      isUpvoted: true,
      upvotesCount: answer.likes.length,
    });
  } catch (error) {
    console.error("Like answer error:", error);

    return res.status(500).json({
      message: "Failed to like answer",
    });
  }
}

// DELETE /api/questions/answers/:answerId/like
export async function unlikeAnswer(req, res) {
  try {
    const { answerId } = req.params;

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    const answer = await Answer.findByIdAndUpdate(
      answerId,
      {
        $pull: {
          likes: req.user.userId,
        },
      },
      { returnDocument: "after" }
    ).select("likes");

    if (!answer) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

return res.json({
  message: "Upvote removed successfully",
  isUpvoted: false,
  upvotesCount: answer.likes.length,
});
  } catch (error) {
    console.error("Unlike answer error:", error);

    return res.status(500).json({
      message: "Failed to remove like",
    });
  }
}

// PATCH /api/questions/answers/:answerId
export async function updateAnswer(req, res) {
  try {
    const { answerId } = req.params;

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    const body =
      typeof req.body.body === "string"
        ? req.body.body.trim()
        : "";

    if (!body) {
      return res.status(400).json({
        message: "Answer cannot be empty",
      });
    }

    if (body.length > 5000) {
      return res.status(400).json({
        message: "Answer cannot exceed 5000 characters",
      });
    }

    const answer = await Answer.findById(answerId);

    if (!answer) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

    if (String(answer.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot edit this answer",
      });
    }

    answer.body = body;

    await answer.save();
    await answer.populate("author", authorFields);

    return res.json({
      message: "Answer updated successfully",
      answer: formatAnswer(
        answer.toObject(),
        req.user.userId
      ),
    });
  } catch (error) {
    console.error("Update answer error:", error);

    return res.status(500).json({
      message: "Failed to update answer",
    });
  }
}

// DELETE /api/questions/answers/:answerId
export async function deleteAnswer(req, res) {
  try {
    const { answerId } = req.params;

    if (!mongoose.isValidObjectId(answerId)) {
      return res.status(400).json({
        message: "Invalid answer ID",
      });
    }

    const answer = await Answer.findById(answerId);

    if (!answer) {
      return res.status(404).json({
        message: "Answer not found",
      });
    }

    if (String(answer.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot delete this answer",
      });
    }

    await AnswerComment.deleteMany({
  answer: answerId,
});
await answer.deleteOne();

    return res.json({
      message: "Answer deleted successfully",
    });
  } catch (error) {
    console.error("Delete answer error:", error);

    return res.status(500).json({
      message: "Failed to delete answer",
    });
  }
}