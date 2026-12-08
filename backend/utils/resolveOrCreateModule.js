import { createHash } from "node:crypto";
import Module from "../models/Module.js";

function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export default async function resolveOrCreateModule({
  name,
  code = "",
  university,
  faculty,
  department,
  program = "",
  academicYear,
  semester,
  createdBy,
}) {
  const normalizedName = String(name ?? "").trim();
  const normalizedUniversity = String(university ?? "").trim();
  const normalizedFaculty = String(faculty ?? "").trim();
  const normalizedDepartment = String(department ?? "").trim();
  const normalizedProgram = String(program ?? "").trim();
  const normalizedSemester = String(semester ?? "").trim();
  const year = Number(academicYear);

  // Incomplete academic information cannot identify a module reliably.
  if (
    !normalizedName ||
    !normalizedUniversity ||
    !normalizedFaculty ||
    !normalizedDepartment ||
    !normalizedSemester ||
    !Number.isInteger(year) ||
    year < 1 ||
    year > 5 ||
    !createdBy
  ) {
    return null;
  }

  const identityParts = [
    normalizedName,
    normalizedUniversity,
    normalizedFaculty,
    normalizedDepartment,
    normalizedProgram,
    year,
    normalizedSemester,
  ].map(normalize);

  const identityKey = createHash("sha256")
    .update(identityParts.join("|"))
    .digest("hex");

  const moduleData = {
    name: normalizedName,
    code: String(code ?? "").trim(),
    university: normalizedUniversity,
    faculty: normalizedFaculty,
    department: normalizedDepartment,
    program: normalizedProgram,
    academicYear: year,
    semester: normalizedSemester,
    identityKey,
    createdBy,
  };

  try {
    return await Module.findOneAndUpdate(
      { identityKey },
      { $setOnInsert: moduleData },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );
  } catch (error) {
    // Handle two users creating the same module simultaneously.
    if (error.code === 11000) {
      const existingModule = await Module.findOne({ identityKey });

      if (existingModule) {
        return existingModule;
      }
    }

    throw error;
  }
}