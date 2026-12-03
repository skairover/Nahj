import User from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createHash, randomBytes } from "node:crypto";
import { sendPasswordResetEmail } from "../services/emailService.js";

// Rules mirrored on the frontend (src/lib/authValidation.js). Keep the two in sync.
const NAME_MIN = 3;
const NAME_MAX = 30;
const EMAIL_MAX = 254;
const PASSWORD_MIN = 8;
// bcrypt only reads the first 72 bytes of a password and ignores the rest.
const PASSWORD_MAX_BYTES = 72;
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[^\s@.]{2,}$/;

// Returns an error message, or null when the input is fine.
function validateRegistration({ name, email, password }) {
  // Only accept strings. A JSON body can send objects such as { "$ne": null },
  // and those must never reach a database query or bcrypt.
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return "Name, email and password are required";
  }

  const trimmedName = name.trim();
  if (trimmedName.length < NAME_MIN || trimmedName.length > NAME_MAX) {
    return `Name must be between ${NAME_MIN} and ${NAME_MAX} characters`;
  }

  const trimmedEmail = email.trim();
  if (trimmedEmail.length > EMAIL_MAX || !EMAIL_RE.test(trimmedEmail)) {
    return "Enter a valid email address";
  }

  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters`;
  }
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    return "Password is too long";
  }

  return null;
}


export async function register(req, res) {
  try {
    const invalid = validateRegistration(req.body ?? {});
    if (invalid) {
      return res.status(400).json({
        message: invalid,
      });
    }

    const { name, email, password } = req.body;
    const cleanName = name.trim();
    const cleanEmail = email.trim();


    const existingUser = await User.findOne({
      email: cleanEmail,
    });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }


    const hashedPassword = await bcrypt.hash(
      password,
      10
    );


    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
    });


    const token = jwt.sign(
      {
        userId: user._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );


    res.status(201).json({
      user: {
        id: user._id,
        username: user.name,
        email: user.email,
      },
      token,
    });


  } catch (error) {
    // Log the details, but do not send internal error text to the browser.
    console.error("register failed:", error);
    res.status(500).json({
      message: "Something went wrong",
    });
  }
}


export async function login(req, res) {
  try {

    const { email, password } = req.body ?? {};

    // Same message as a wrong password, so this reveals nothing about accounts.
    // Strings only, so an object like { "$ne": null } cannot be used as a query.
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }


    const user = await User.findOne({
      email: email.trim(),
    });


    if (!user) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }


    const match = await bcrypt.compare(
      password,
      user.password
    );


    if (!match) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }


    const token = jwt.sign(
      {
        userId: user._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );


    res.json({
      user: {
        id: user._id,
        username: user.name,
        email: user.email,
      },
      token,
    });


  } catch(error) {
    console.error("login failed:", error);
    res.status(500).json({
      message: "Something went wrong"
    });
  }
}

const RESET_TOKEN_EXPIRY = 30 * 60 * 1000;

const RESET_RESPONSE =
  "If an account with that email exists, a password reset link has been sent.";

export async function forgotPassword(req, res) {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    // Always return the same response to avoid revealing registered emails.
    if (!email || email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
      return res.status(200).json({ message: RESET_RESPONSE });
    }

    const user = await User.findOne({ email });

    if (user) {
      const resetToken = randomBytes(32).toString("hex");

      const hashedToken = createHash("sha256")
        .update(resetToken)
        .digest("hex");

      user.passwordResetToken = hashedToken;
      user.passwordResetExpires = new Date(
        Date.now() + RESET_TOKEN_EXPIRY
      );

      await user.save();

      try {
        if (!process.env.CLIENT_URL) {
          throw new Error("CLIENT_URL is not configured");
        }

        const resetUrl = new URL(
          "/reset-password",
          process.env.CLIENT_URL
        );

        resetUrl.searchParams.set("token", resetToken);

        await sendPasswordResetEmail(user.email, resetUrl.toString());
      } catch (emailError) {
        // Invalidate the token if the email could not be delivered.
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;

        await user.save().catch((saveError) => {
          console.error("Could not clear reset token:", saveError);
        });

        console.error("Password reset email failed:", emailError);
      }
    }

    return res.status(200).json({ message: RESET_RESPONSE });
  } catch (error) {
    console.error("forgotPassword failed:", error);

    return res.status(500).json({
      message: "Unable to process your request. Please try again later.",
    });
  }
}

export async function resetPassword(req, res) {
    console.log("[Reset] Request received");
  try {
    const { token, password } = req.body ?? {};

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid or expired reset link.",
      });
    }

    if (password.length < PASSWORD_MIN) {
      return res.status(400).json({
        message: `Password must be at least ${PASSWORD_MIN} characters`,
      });
    }

    if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
      return res.status(400).json({
        message: "Password is too long",
      });
    }

    const hashedToken = createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select("+passwordResetToken +passwordResetExpires");

    console.log("[Reset] Token lookup:", Boolean(user));
    if (!user) {
      return res.status(400).json({
        message: "This reset link is invalid or has expired. Please request a new one.",
      });
    }

    user.password = await bcrypt.hash(password, 10);

    // A reset token can only be used once.
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();
    console.log("[Reset] Password successfully updated");

    return res.status(200).json({
      message: "Your password has been reset. You can now sign in.",
    });
  } catch (error) {
    console.error("resetPassword failed:", error);

    return res.status(500).json({
      message: "Something went wrong. Please try again.",
    });
  }
}
