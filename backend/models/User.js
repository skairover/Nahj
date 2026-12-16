import mongoose from "mongoose";

const avatarColors = [
  "#2563EB",
  "#16A34A",
  "#9333EA",
  "#DB6B28",
  "#0891B2",
  "#DB2777",
];

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 30,
  },

  username: {
    type: String,
    trim: true,
    lowercase: true,
    minlength: 3,
    maxlength: 24,
    unique: true,
    sparse: true,
    match: /^[a-z0-9_]+$/,
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  password: {
    type: String,
    required: true,
  },

  // Profile images
  avatar: {
    type: String,
    default: "",
  },

  coverImage: {
    type: String,
    default: "",
  },
  avatarPublicId: {
    type: String,
    default: "",
    select: false,
  },
  coverImagePublicId: {
    type: String,
    default: "",
    select: false,
  },

  // Personal information
  bio: {
    type: String,
    default: "",
    maxlength: 160,
  },

  university: {
    type: String,
    default: "",
    trim: true,
  },

  faculty: {
    type: String,
    default: "",
    trim: true,
  },

  department: {
    type: String,
    default: "",
    trim: true,
  },
  program: {
  type: String,
  default: "",
  trim: true,
  maxlength: 150,
},

  location: {
    type: String,
    default: "",
    trim: true,
  },

  website: {
    type: String,
    default: "",
    trim: true,
  },
  profileVisibility: {
  type: String,
  enum: ["public", "followers"],
  default: "public",
},

  academicYear: {
    type: Number,
    min: 1,
    max: 5,
  },
  semester: {
  type: String,
  default: "",
  trim: true,
  maxlength: 20,
},

selectedModules: {
  type: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Module",
    },
  ],
  default: [],
  validate: {
    validator: (modules) =>
      modules.length <= 30 &&
      new Set(modules.map(String)).size === modules.length,
    message: "You can select up to 30 unique modules",
  },
},

  // Presence
  isOnline: {
    type: Boolean,
    default: false,
  },

  lastSeen: {
    type: Date,
    default: null,
  },

  color: {
    type: String,
    default: () =>
      avatarColors[Math.floor(Math.random() * avatarColors.length)],
  },
  passwordResetToken: {
  type: String,
  select: false,
  index: true,
},
passwordResetExpires: {
  type: Date,
  select: false,
},
});
UserSchema.index({ selectedModules: 1 });

export default mongoose.models.User ||
  mongoose.model("User", UserSchema);