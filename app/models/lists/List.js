import mongoose from "mongoose";
import { vocabularyItemSchema, uploadSchema } from "../shared/commonSchemas.js";

const listSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: false,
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
      enum: ["active", "archived"],
      default: "active",
    },
    listType: {
      type: String,
      enum: ["lesson", "vocabularyBook"],
      default: "lesson",
    },
    // Practice-related fields
    lastPracticedAt: {
      type: Date,
      required: false,
    },
    totalPracticeSessions: {
      type: Number,
      default: 0,
    },
    // Optional: track completion
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
listSchema.index({ ownerId: 1, studyLanguage: 1 });
listSchema.index({ status: 1 });
listSchema.index({ ownerId: 1, status: 1 });

const List = mongoose.model("List", listSchema);

export default List;
