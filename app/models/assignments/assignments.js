import mongoose from "mongoose";
import { vocabularyItemSchema, uploadSchema } from "../shared/commonSchemas.js";

const assignmentSchema = new mongoose.Schema(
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
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    lessonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lesson",
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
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
      enum: ["active", "completed", "archived"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
assignmentSchema.index({ classId: 1, status: 1 });
assignmentSchema.index({ ownerId: 1 });
assignmentSchema.index({ lessonId: 1 });

const Assignment = mongoose.model("Assignment", assignmentSchema);

export default Assignment;
