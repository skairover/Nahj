import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    module: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    moduleId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Module",
  default: null,
  index: true,
},

    university: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },

    faculty: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },

    department: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },

    semester: {
      type: String,
      trim: true,
      default: "",
      maxlength: 20,
    },

    academicYear: {
      type: Number,
      min: 1,
      max: 5,
    },

    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: "A question can have at most 10 tags",
      },
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    likes: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
      default: [],
    },

  },
  {
    timestamps: true,
  }
);

questionSchema.index({
  university: 1,
  faculty: 1,
  department: 1,
  module: 1,
  createdAt: -1,
});

questionSchema.index({
  title: "text",
  body: "text",
  module: "text",
  tags: "text",
});

export default mongoose.models.Question ||
  mongoose.model("Question", questionSchema);