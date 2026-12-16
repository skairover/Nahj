import mongoose from "mongoose";
import Question from "../models/Question.js";
import Answer from "../models/Answer.js";
import User from "../models/User.js";
import AnswerComment from "../models/AnswerComment.js";
import createNotification from "../utils/CreateNotification.js";
import resolveOrCreateModule from "../utils/resolveOrCreateModule.js";

const authorFields = "name username avatar color university faculty department";

function cleanText(value, maxLength = 150) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseTags(value) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  return [
    ...new Set(
      values.map((tag) => cleanText(tag, 30).toLowerCase()).filter(Boolean),
    ),
  ].slice(0, 10);
}

function formatQuestion(question, userId, answersCount = 0) {
  const { likes = [], ...questionData } = question;

  const isUpvoted = likes.some((id) => String(id) === String(userId));

  return {
    ...questionData,

    upvotesCount: likes.length,
    isUpvoted,
    answersCount,

    // Temporary compatibility with the existing frontend.
    likesCount: likes.length,
    isLiked: isUpvoted,
  };
}

// GET /api/questions
export async function getQuestions(req, res) {
  try {
    const {
      q = "",
      module,
      moduleId,
      moduleIds,
      university,
      faculty,
      department,
      semester,
    } = req.query;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      40,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 12),
    );

    const filter = {};
    const requestedModuleIds = moduleIds
      ? String(moduleIds)
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      : [];

    if (requestedModuleIds.length > 0) {
      if (
        moduleId ||
        requestedModuleIds.length > 30 ||
        requestedModuleIds.some((id) => !mongoose.isValidObjectId(id))
      ) {
        return res.status(400).json({
          message: "Invalid module IDs",
        });
      }

      filter.moduleId = { $in: requestedModuleIds };
    } else if (moduleId) {
      if (!mongoose.isValidObjectId(moduleId)) {
        return res.status(400).json({
          message: "Invalid module ID",
        });
      }

      filter.moduleId = moduleId;
    }

    for (const [field, value] of Object.entries({
      module,
      university,
      faculty,
      department,
      semester,
    })) {
      const normalizedValue = cleanText(value, 150);

      if (normalizedValue) {
        filter[field] = {
          $regex: escapeRegex(normalizedValue),
          $options: "i",
        };
      }
    }

    const search = cleanText(q, 100);

    if (search) {
      const expression = {
        $regex: escapeRegex(search),
        $options: "i",
      };

      filter.$or = [
        { title: expression },
        { body: expression },
        { module: expression },
        { tags: expression },
      ];
    }

    const sortOrder = req.query.sort === "newest" ? "newest" : "popular";

 const unansweredOnly = req.query.unanswered === "true";

const buildMatchPipeline = () => {
  const pipeline = [{ $match: filter }];

  if (unansweredOnly) {
    pipeline.push(
      {
        $lookup: {
          from: Answer.collection.name,
          localField: "_id",
          foreignField: "question",
          as: "answerDocs",
        },
      },
      {
        $match: {
          "answerDocs.0": { $exists: false },
        },
      },
      {
        $project: {
          answerDocs: 0,
        },
      }
    );
  }

  return pipeline;
};

const [questions, totalResult] = await Promise.all([
  Question.aggregate([
    ...buildMatchPipeline(),
    {
      $addFields: {
        upvotesCount: {
          $size: { $ifNull: ["$likes", []] },
        },
      },
    },
    {
      $sort:
        sortOrder === "popular"
          ? { upvotesCount: -1, createdAt: -1 }
          : { createdAt: -1 },
    },
    { $skip: (page - 1) * limit },
    { $limit: limit },
  ]),

  Question.aggregate([
    ...buildMatchPipeline(),
    { $count: "total" },
  ]),
]);

const total = totalResult[0]?.total || 0;

    await Question.populate(questions, {
      path: "author",
      select: authorFields,
    });

    const answerCounts = await Answer.aggregate([
      {
        $match: {
          question: {
            $in: questions.map((question) => question._id),
          },
        },
      },
      {
        $group: {
          _id: "$question",
          count: { $sum: 1 },
        },
      },
    ]);

    const answerCountMap = new Map(
      answerCounts.map((item) => [String(item._id), item.count]),
    );

    const formattedQuestions = questions.map((question) =>
      formatQuestion(
        question,
        req.user.userId,
        answerCountMap.get(String(question._id)) || 0,
      ),
    );

    return res.json({
      questions: formattedQuestions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get questions error:", error);

    return res.status(500).json({
      message: "Failed to retrieve questions",
    });
  }
}

// GET /api/questions/:id
export async function getQuestionById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    const question = await Question.findById(id)
      .populate("author", authorFields)
      .lean();

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const answersCount = await Answer.countDocuments({
      question: id,
    });

    return res.json({
      question: formatQuestion(question, req.user.userId, answersCount),
    });
  } catch (error) {
    console.error("Get question error:", error);

    return res.status(500).json({
      message: "Failed to retrieve question",
    });
  }
}

// POST /api/questions
export async function createQuestion(req, res) {
  try {
    const title = cleanText(req.body.title, 160);
    const body = cleanText(req.body.body, 5000);
    const module = cleanText(req.body.module, 100);

    if (!title || !body || !module) {
      return res.status(400).json({
        message: "Title, question details and module are required",
      });
    }

    const author = await User.findById(req.user.userId).select(
      "university faculty department academicYear",
    );

    if (!author) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const requestedAcademicYear = req.body.academicYear
      ? Number(req.body.academicYear)
      : author.academicYear;
    const university =
      cleanText(req.body.university, 150) || author.university || "";

    const faculty = cleanText(req.body.faculty, 150) || author.faculty || "";

    const department =
      cleanText(req.body.department, 150) || author.department || "";

    const semester = cleanText(req.body.semester, 20);
    const program = cleanText(req.body.program, 150);

    const resolvedModule = await resolveOrCreateModule({
      name: module,
      university,
      faculty,
      department,
      program,
      academicYear: requestedAcademicYear,
      semester,
      createdBy: author._id,
    });

    const question = await Question.create({
      title,
      body,
      module,

      moduleId: resolvedModule?._id || null,

      university,
      faculty,
      department,
      semester,

      academicYear: requestedAcademicYear,
      tags: parseTags(req.body.tags),

      author: author._id,
    });

    await question.populate("author", authorFields);

    return res.status(201).json({
      message: "Question posted successfully",
      question: formatQuestion(question.toObject(), req.user.userId, 0),
    });
  } catch (error) {
    console.error("Create question error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Failed to post question",
    });
  }
}

// POST /api/questions/:id/like
export async function likeQuestion(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    let question = await Question.findOneAndUpdate(
      {
        _id: id,
        likes: { $ne: userId },
      },
      {
        $addToSet: {
          likes: userId,
        },
      },
      { returnDocument: "after" },
    ).select("likes author");

    const newlyLiked = Boolean(question);

    if (!question) {
      question = await Question.findById(id).select("likes author");
    }

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    if (newlyLiked) {
      await createNotification({
        io: req.app.get("io"),
        recipient: question.author,
        sender: userId,
        type: "question_like",
        entityType: "question",
        entityId: question._id,
        message: "upvoted your question",
        link: `/questions/${id}`,
      });
    }

    return res.json({
      message: "Question upvoted successfully",
      isUpvoted: true,
      upvotesCount: question.likes.length,
      isLiked: true,
      likesCount: question.likes.length,
    });
  } catch (error) {
    console.error("Like question error:", error);

    return res.status(500).json({
      message: "Failed to like question",
    });
  }
}

// DELETE /api/questions/:id/like
export async function unlikeQuestion(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    const question = await Question.findByIdAndUpdate(
      id,
      {
        $pull: {
          likes: req.user.userId,
        },
      },
      { returnDocument: "after" },
    ).select("likes");

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    return res.json({
      message: "Upvote removed successfully",
      isUpvoted: false,
      upvotesCount: question.likes.length,
      isLiked: false,
      likesCount: question.likes.length,
    });
  } catch (error) {
    console.error("Unlike question error:", error);

    return res.status(500).json({
      message: "Failed to remove question like",
    });
  }
}

// PATCH /api/questions/:id
export async function updateQuestion(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    const question = await Question.findById(id);

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    if (String(question.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot edit this question",
      });
    }

    const {
      title,
      body,
      module,
      university,
      faculty,
      department,
      semester,
      academicYear,
      tags,
    } = req.body;

    if (title !== undefined) {
      const value = cleanText(title, 160);

      if (!value) {
        return res.status(400).json({
          message: "Title cannot be empty",
        });
      }

      question.title = value;
    }

    if (body !== undefined) {
      const value = cleanText(body, 5000);

      if (!value) {
        return res.status(400).json({
          message: "Question details cannot be empty",
        });
      }

      question.body = value;
    }

    if (module !== undefined) {
      const value = cleanText(module, 100);

      if (!value) {
        return res.status(400).json({
          message: "Module cannot be empty",
        });
      }

      question.module = value;
    }

    if (university !== undefined) {
      question.university = cleanText(university, 150);
    }

    if (faculty !== undefined) {
      question.faculty = cleanText(faculty, 150);
    }

    if (department !== undefined) {
      question.department = cleanText(department, 150);
    }

    if (semester !== undefined) {
      question.semester = cleanText(semester, 20);
    }

    if (academicYear !== undefined) {
      const year = Number(academicYear);

      if (!Number.isFinite(year)) {
        return res.status(400).json({
          message: "Invalid academic year",
        });
      }

      question.academicYear = year;
    }

    if (tags !== undefined) {
      question.tags = parseTags(tags);
    }

    await question.save();
    await question.populate("author", authorFields);

    return res.json({
      message: "Question updated successfully",
      question: formatQuestion(
        question.toObject(),
        req.user.userId,
        await Answer.countDocuments({ question: id }),
      ),
    });
  } catch (error) {
    console.error("Update question error:", error);

    return res.status(500).json({
      message: "Failed to update question",
    });
  }
}

// DELETE /api/questions/:id
export async function deleteQuestion(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid question ID",
      });
    }

    const question = await Question.findById(id);

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    if (String(question.author) !== String(req.user.userId)) {
      return res.status(403).json({
        message: "You cannot delete this question",
      });
    }

    // Delete all answers belonging to this question.
    await Answer.deleteMany({ question: id });
    await AnswerComment.deleteMany({
      question: id,
    });

    await question.deleteOne();

    return res.json({
      message: "Question and its answers deleted successfully",
    });
  } catch (error) {
    console.error("Delete question error:", error);

    return res.status(500).json({
      message: "Failed to delete question",
    });
  }
}
