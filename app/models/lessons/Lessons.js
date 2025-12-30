import mongoose from "mongoose";
import { vocabularyItemSchema, uploadSchema } from "../shared/commonSchemas.js";

const lessonSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    studyLanguage: {
      type: String,
      required: true,
      trim: true,
    },
    knownLanguage: {
      type: String,
      required: true,
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    prompt: {
      type: String,
      required: false,
      trim: true,
    },
    uploads: [uploadSchema],
    vocabulary: [vocabularyItemSchema],
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
lessonSchema.index({ ownerId: 1, studyLanguage: 1 });
lessonSchema.index({ status: 1 });

const Lesson = mongoose.model("Lesson", lessonSchema);

export default Lesson;