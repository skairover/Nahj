
import mongoose from "mongoose";
import { createHash } from "node:crypto";

function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

const moduleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    code: {
      type: String,
      trim: true,
      default: "",
      maxlength: 40,
    },

    university: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    faculty: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    program: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },

    academicYear: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    semester: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    identityKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Generate a consistent identity to prevent duplicate modules
// caused by differences in capitalization or spacing.
moduleSchema.pre("validate", function () {
  const parts = [
    this.name,
    this.university,
    this.faculty,
    this.department,
    this.program,
    this.academicYear,
    this.semester,
  ].map(normalize);

  this.identityKey = createHash("sha256")
    .update(parts.join("|"))
    .digest("hex");
});

moduleSchema.index({
  university: 1,
  faculty: 1,
  department: 1,
  academicYear: 1,
  semester: 1,
  name: 1,
});

export default mongoose.models.Module ||
  mongoose.model("Module", moduleSchema);
