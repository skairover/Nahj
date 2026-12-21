import mongoose from "mongoose";
import Module from "../models/Module.js";
import Resource from "../models/Resource.js";
import Question from "../models/Question.js";
import User from "../models/User.js";
import Follow from "../models/Follow.js";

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
  academicYear,
  semester,
})) {
  const normalizedValue = cleanText(value);

  if (normalizedValue) {
    filter[field] =
      field === "academicYear"
        ? Number(normalizedValue)
        : normalizedValue;
  }
}

if (program === "__none__") {
  filter.program = { $in: ["", null] };
} else {
  const normalizedProgram = cleanText(program);

  if (normalizedProgram) {
    filter.program = normalizedProgram;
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

// GET /api/modules/options?field=faculty&university=...
export async function getModuleOptions(req, res) {
  try {
    const allowedFields = [
      "university",
      "faculty",
      "department",
      "program",
      "academicYear",
      "semester",
    ];

    const field = cleanText(req.query.field, 30);

    if (!allowedFields.includes(field)) {
      return res.status(400).json({
        message: "Invalid module option field",
      });
    }

    const filter = { isActive: true };

    for (const filterField of allowedFields) {
      if (filterField === field) continue;

      const value = req.query[filterField];

      if (value === undefined || value === "") continue;

      if (filterField === "program" && value === "__none__") {
        filter.program = { $in: ["", null] };
        continue;
      }

      if (filterField === "academicYear") {
        const year = Number(value);

        if (!Number.isInteger(year) || year < 1 || year > 5) {
          return res.status(400).json({
            message: "Invalid academic year",
          });
        }

        filter.academicYear = year;
        continue;
      }

      filter[filterField] = cleanText(value);
    }

    const values = await Module.distinct(field, filter);

    const uniqueValues = new Map();

    for (const value of values) {
      if (value === null || value === undefined) continue;

      const normalized = String(value).trim();

      if (!normalized) continue;

      const key = normalized.toLowerCase();

      if (!uniqueValues.has(key)) {
        uniqueValues.set(key, normalized);
      }
    }

    const options = [...uniqueValues.values()].map((value) => ({
      value: String(value),
      label:
        field === "academicYear"
          ? `Year ${value}`
          : field === "semester"
            ? `Semester ${value}`
            : value,
    }));

    if (
      field === "program" &&
      values.some((value) => value === "" || value === null)
    ) {
      options.push({
        value: "__none__",
        label: "Program not specified",
      });
    }

    options.sort((a, b) =>
      a.label.localeCompare(b.label, undefined, {
        numeric: true,
        sensitivity: "base",
      })
    );

    return res.json({ options });
  } catch (error) {
    console.error("Get module options error:", error);

    return res.status(500).json({
      message: "Failed to retrieve module options",
    });
  }
}

// GET /api/modules/:id/students
export async function getModuleStudents(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid module ID",
      });
    }

    const moduleExists = await Module.exists({
      _id: id,
      isActive: true,
    });

    if (!moduleExists) {
      return res.status(404).json({
        message: "Module not found",
      });
    }

    // Find students whom the current user follows.
    const followedUserIds = await Follow.distinct("following", {
      follower: req.user.userId,
      status: "accepted",
    });

    // The current user can always see their own profile.
    const visibleUserIds = [
      ...followedUserIds,
      new mongoose.Types.ObjectId(req.user.userId),
    ];

    const filter = {
      selectedModules: id,
      $or: [
        { profileVisibility: { $ne: "followers" } },
        { _id: { $in: visibleUserIds } },
      ],
    };

    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      30,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 12)
    );

    const [students, total] = await Promise.all([
      User.find(filter)
        .select("name username avatar color")
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    return res.json({
      students,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get module students error:", error);

    return res.status(500).json({
      message: "Failed to retrieve module students",
    });
  }
}