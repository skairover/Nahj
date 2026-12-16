import User from "../models/User.js";
import mongoose from "mongoose";
import Follow from "../models/Follow.js";
import { randomUUID } from "node:crypto";
import { deleteCloudinaryAsset, uploadImageDataUri } from "../services/cloudinary.js";
import Module from "../models/Module.js";
const selectedModuleFields =
  "name code university faculty department program academicYear semester";

function normalizeAcademicValue(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function moduleMatchesProfile(module, user) {
  const fields = [
    "university",
    "faculty",
    "department",
    "program",
    "semester",
  ];

  for (const field of fields) {
    if (
      user[field] &&
      normalizeAcademicValue(user[field]) !==
        normalizeAcademicValue(module[field])
    ) {
      return false;
    }
  }

  if (
    user.academicYear &&
    user.academicYear !== module.academicYear
  ) {
    return false;
  }

  return true;
}

async function addFollowInfo(user, targetId, viewerId) {
  const isOwnProfile = String(targetId) === String(viewerId);

  const [
    followerCount,
    followingCount,
    relationship,
    isFollowedBy,
    incomingRequest,
  ] = await Promise.all([
    Follow.countDocuments({
      following: targetId,
      status: "accepted",
    }),

    Follow.countDocuments({
      follower: targetId,
      status: "accepted",
    }),

    Follow.findOne({
      follower: viewerId,
      following: targetId,
    })
      .select("status")
      .lean(),

    Follow.exists({
      follower: targetId,
      following: viewerId,
      status: "accepted",
    }),

    isOwnProfile
      ? Promise.resolve(null)
      : Follow.findOne({
          follower: targetId,
          following: viewerId,
          status: "pending",
        })
          .select("_id")
          .lean(),
  ]);

  return {
    ...user,
    followerCount,
    followingCount,
    followStatus: relationship?.status || "none",
    isFollowedBy: Boolean(isFollowedBy),
    incomingFollowRequestId: incomingRequest?._id || null,
  };
}
export async function getUserProfile(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(id)
      .select(
        "name username avatar coverImage bio university faculty department program semester location website academicYear color isOnline lastSeen profileVisibility",
      )
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!user.username) {
      user.username = user.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 24);
    }

    const profile = await addFollowInfo(user, id, req.user.userId);

    const isOwner = String(user._id) === String(req.user.userId);

    const privacyRestricted =
      !isOwner &&
      profile.profileVisibility === "followers" &&
      profile.followStatus !== "accepted";

    if (privacyRestricted) {
      return res.json({
        user: {
          _id: user._id,
          name: user.name,
          username: user.username,
          avatar: user.avatar,
          coverImage: user.coverImage,
          color: user.color,

          profileVisibility: user.profileVisibility,
          privacyRestricted: true,

          followerCount: profile.followerCount,
          followingCount: profile.followingCount,
          followStatus: profile.followStatus,
          isFollowedBy: profile.isFollowedBy,
          incomingFollowRequestId: profile.incomingFollowRequestId,
        },
      });
    }

    res.json({
      user: {
        ...profile,
        privacyRestricted: false,
      },
    });
  } catch (err) {
    console.error("Get public profile error:", err);

    res.status(500).json({
      message: "Failed to retrieve profile",
    });
  }
}

const profileFields =
  "name username email avatar coverImage bio university faculty department program semester location website academicYear color isOnline lastSeen profileVisibility selectedModules";
// GET authenticated user's profile
export async function getMyProfile(req, res) {
  try {
const user = await User.findById(req.user.userId)
  .select(profileFields)
  .populate("selectedModules", selectedModuleFields)
  .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Compatibility with accounts created before usernames existed.
    if (!user.username) {
      user.username = user.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 24);

      if (user.username.length < 3) {
        user.username = "student";
      }
    }

    const profile = await addFollowInfo(user, user._id, req.user.userId);

    res.json({ user: profile });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve profile",
    });
  }
}

// UPDATE authenticated user's profile
export async function updateMyProfile(req, res) {
  const newlyUploadedImages = [];

  try {
    const allowedFields = [
      "avatar",
      "coverImage",
      "name",
      "username",
      "bio",
      "university",
      "faculty",
      "department",
      "location",
      "website",
      "academicYear",
      "profileVisibility",
      "program",
"semester",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (Object.hasOwn(req.body, field)) {
        let value = req.body[field];

        if (typeof value === "string") value = value.trim();
        if (field === "username" && typeof value === "string") {
          value = value.toLowerCase();
        }
        updates[field] = value;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No valid profile fields provided" });
    }

    const currentUser = await User.findById(req.user.userId).select(
      "+avatarPublicId +coverImagePublicId",
    );

    if (!currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const previousImagesToDelete = [];


    for (const field of ["avatar", "coverImage"]) {
      const dataUri = updates[field];
      if (typeof dataUri !== "string" || !dataUri.startsWith("data:image/")) {
        continue;
      }

      const publicIdField = field === "avatar" ? "avatarPublicId" : "coverImagePublicId";
      const uploaded = await uploadImageDataUri(dataUri, {
        folder: `nahj/profile/${field === "avatar" ? "avatars" : "covers"}`,
        public_id: randomUUID(),
        overwrite: false,
      });

      newlyUploadedImages.push({
        publicId: uploaded.public_id,
        resourceType: "image",
        deliveryType: "upload",
      });

      updates[field] = uploaded.secure_url;
      updates[publicIdField] = uploaded.public_id;

      if (currentUser[publicIdField] && currentUser[publicIdField] !== uploaded.public_id) {
        previousImagesToDelete.push(currentUser[publicIdField]);
      }
    }

    if (updates.academicYear !== undefined) {
      updates.academicYear =
        updates.academicYear === "" ? undefined : Number(updates.academicYear);
    }

    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $set: updates },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select(profileFields);
    await user.populate("selectedModules", selectedModuleFields);

    if (!user) {
      throw new Error("User not found");
    }

    for (const publicId of previousImagesToDelete) {
      try {
        await deleteCloudinaryAsset(publicId, {
          resourceType: "image",
          deliveryType: "upload",
        });
      } catch (cleanupError) {
        console.error("Could not delete replaced profile image:", cleanupError.message);
      }
    }

    return res.json({
      message: "Profile updated successfully",
      user,
    });
  } catch (err) {
    for (const asset of newlyUploadedImages) {
      try {
        await deleteCloudinaryAsset(asset.publicId, {
          resourceType: asset.resourceType,
          deliveryType: asset.deliveryType,
        });
      } catch (cleanupError) {
        console.error("Could not clean up failed profile image:", cleanupError.message);
      }
    }

    if (err.code === 11000) {
      return res.status(409).json({ message: "This username is already taken" });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }

    console.error("Profile update error:", err);
    return res.status(502).json({
      message: "Failed to update profile. Please try again.",
    });
  }
}

// POST /api/users/me/modules/:moduleId
export async function addMyModule(req, res) {
  try {
    const { moduleId } = req.params;

    if (!mongoose.isValidObjectId(moduleId)) {
      return res.status(400).json({
        message: "Invalid module ID",
      });
    }

    const [user, academicModule] = await Promise.all([
      User.findById(req.user.userId),
      Module.findOne({
        _id: moduleId,
        isActive: true,
      }),
    ]);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!academicModule) {
      return res.status(404).json({
        message: "Module not found",
      });
    }

    if (!moduleMatchesProfile(academicModule, user)) {
      return res.status(409).json({
        message:
          "This module does not match your academic profile. Update your profile first.",
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        $addToSet: {
          selectedModules: academicModule._id,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    )
      .select(profileFields)
      .populate("selectedModules", selectedModuleFields);

    return res.json({
      message: "Module added to your study list",
      selectedModules: updatedUser.selectedModules,
    });
  } catch (error) {
    console.error("Add selected module error:", error);

    return res.status(500).json({
      message: "Failed to add module",
    });
  }
}

// DELETE /api/users/me/modules/:moduleId
export async function removeMyModule(req, res) {
  try {
    const { moduleId } = req.params;

    if (!mongoose.isValidObjectId(moduleId)) {
      return res.status(400).json({
        message: "Invalid module ID",
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.userId,
      {
        $pull: {
          selectedModules: moduleId,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    )
      .select(profileFields)
      .populate("selectedModules", selectedModuleFields);

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.json({
      message: "Module removed from your study list",
      selectedModules: updatedUser.selectedModules,
    });
  } catch (error) {
    console.error("Remove selected module error:", error);

    return res.status(500).json({
      message: "Failed to remove module",
    });
  }
}

// SEARCH USERS
export async function searchUsers(req, res) {
  try {
    const query = req.query.q || "";

    const users = await User.find({
      name: {
        $regex: query,
        $options: "i",
      },
      _id: {
        $ne: req.user.userId,
      },
    })
      .select(
        "name username avatar color isOnline university faculty department profileVisibility",
      )
      .lean()
      .limit(20);
    const acceptedFollowing = new Set(
      (
        await Follow.find({
          follower: req.user.userId,
          following: { $in: users.map((user) => user._id) },
          status: "accepted",
        }).distinct("following")
      ).map(String),
    );

    const visibleUsers = users.map((user) => {
      const isAcceptedFollower = acceptedFollowing.has(String(user._id));

      if (user.profileVisibility === "followers" && !isAcceptedFollower) {
        return {
          _id: user._id,
          name: user.name,
          username: user.username,
          avatar: user.avatar,
          color: user.color,
        };
      }

      const { profileVisibility, ...publicUser } = user;
      return publicUser;
    });

    res.json(visibleUsers);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
}
