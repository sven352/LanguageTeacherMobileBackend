import mongoose from "mongoose";
import { ObjectId } from "mongodb";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      unique: true,
    },
    preferences: {
      type: Object,
      default: {
        studyLanguage: "fr",
        uiLanguage: "de",
      },
    },
    email: {
      type: String,
      unique: true,
    },
    role: {
      type: String,
      default: "student",
      enum: ["student", "teacher", "user", "admin"],
    },
    classIds: {
      type: [ObjectId],
      default: [],
    },
    hashedPassword: String,
    role: String,
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    provider: {
      type: String,
      required: true,
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationToken: {
      type: String,
      required: false,
      expires: 3600
    },
    passwordResetToken: {
      type: String,
      required: false,
      expires: 3600
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;
