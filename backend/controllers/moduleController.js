import mongoose from "mongoose";
import Module from "../models/Module.js";
import Resource from "../models/Resource.js";
import Question from "../models/Question.js";

function cleanText(value, maxLength = 150) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/modules
export async function getModules(req, res) {
  try {
    const {
      q = "",
      university,
      faculty,
      department,
      program,
      academicYear,
      semester,
    } = req.query;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20),
    );

    const filter = { isActive: true };

    for (const [field, value] of Object.entries({
      university,
      faculty,
      department,
      program,
      semester,
    })) {
      const normalized = cleanText(value);

      if (normalized) {
        filter[field] = {
          $regex: escapeRegex(normalized),
          $options: "i",
        };
      }
    }

    if (academicYear !== undefined && academicYear !== "") {
      const year = Number(academicYear);

      if (!Number.isInteger(year) || year < 1 || year > 5) {
        return res.status(400).json({
          message: "Invalid academic year",
        });
      }

      filter.academicYear = year;
    }

    const search = cleanText(q, 100);

    if (search) {
      const expression = {
        $regex: escapeRegex(search),
        $options: "i",
      };

      filter.$or = [
        { name: expression },
        { code: expression },
        { university: expression },
        { faculty: expression },
        { department: expression },
        { program: expression },
      ];
    }

    const [modules, total] = await Promise.all([
      Module.find(filter)
        .select(
          "name code university faculty department program academicYear semester createdAt",
        )
        .sort({
          university: 1,
          faculty: 1,
          department: 1,
          academicYear: 1,
          semester: 1,
          name: 1,
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Module.countDocuments(filter),
    ]);
    const moduleIds = modules.map((module) => module._id);

    const [resourceCounts, questionCounts] = await Promise.all([
      Resource.aggregate([
        { $match: { moduleId: { $in: moduleIds } } },
        {
          $group: {
            _id: "$moduleId",
            count: { $sum: 1 },
          },
        },
      ]),

      Question.aggregate([
        { $match: { moduleId: { $in: moduleIds } } },
        {
          $group: {
            _id: "$moduleId",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const resourceCountMap = new Map(
      resourceCounts.map((item) => [String(item._id), item.count]),
    );

    const questionCountMap = new Map(
      questionCounts.map((item) => [String(item._id), item.count]),
    );

    const modulesWithCounts = modules.map((module) => ({
      ...module,
      resourcesCount: resourceCountMap.get(String(module._id)) || 0,
      questionsCount: questionCountMap.get(String(module._id)) || 0,
    }));

    return res.json({
      modules: modulesWithCounts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get modules error:", error);

    return res.status(500).json({
      message: "Failed to retrieve modules",
    });
  }
}

// GET /api/modules/:id
export async function getModuleById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid module ID",
      });
    }

    const module = await Module.findOne({
      _id: id,
      isActive: true,
    })
      .select(
        "name code university faculty department program academicYear semester createdAt",
      )
      .lean();

    if (!module) {
      return res.status(404).json({
        message: "Module not found",
      });
    }

    const [resourcesCount, questionsCount] = await Promise.all([
      Resource.countDocuments({ moduleId: id }),
      Question.countDocuments({ moduleId: id }),
    ]);

    return res.json({
      module: {
        ...module,
        resourcesCount,
        questionsCount,
      },
    });
  } catch (error) {
    console.error("Get module error:", error);

    return res.status(500).json({
      message: "Failed to retrieve module",
    });
  }
}
