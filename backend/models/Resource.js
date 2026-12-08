import mongoose from "mongoose";

const resourceFileSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
    },
    cloudinaryPublicId: {
      type: String,
      default: "",
    },
    cloudinaryResourceType: {
      type: String,
      default: "",
    },
    cloudinaryDeliveryType: {
      type: String,
      default: "",
    },
    cloudinaryFormat: {
      type: String,
      default: "",
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const resourceThumbnailSchema = new mongoose.Schema(
  {
    cloudinaryPublicId: {
      type: String,
      required: true,
    },
    cloudinaryResourceType: {
      type: String,
      default: "image",
    },
    cloudinaryDeliveryType: {
      type: String,
      default: "authenticated",
    },
    cloudinaryFormat: {
      type: String,
      default: "png",
    },
    mimeType: {
      type: String,
      default: "image/png",
    },
    size: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false },
);

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    type: {
      type: String,
      required: true,
      enum: ["summary", "exam", "lecture", "exercise", "project", "other"],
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
    professor: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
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
    examYear: {
      type: Number,
      min: 1900,
      max: 2100,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: "A resource can have at most 10 tags",
      },
    },
    file: {
      type: resourceFileSchema,
      required: true,
    },
    thumbnail: {
  type: resourceThumbnailSchema,
  default: null,
},
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    downloads: {
      type: Number,
      default: 0,
      min: 0,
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
  },
);

resourceSchema.index({
  type: 1,
  university: 1,
  faculty: 1,
  department: 1,
  semester: 1,
  createdAt: -1,
});

resourceSchema.index({ title: "text", description: "text", module: "text", tags: "text" });

export default mongoose.models.Resource ||
  mongoose.model("Resource", resourceSchema);
