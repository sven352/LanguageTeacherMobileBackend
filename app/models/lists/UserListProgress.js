import mongoose from "mongoose";
import { vocabularyProgressSchema, progressTrackingMethods } from "../shared/commonSchemas.js";

/**
 * Main schema to track a user's progress on a specific list
 */
const userListProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    listId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "List",
      required: true,
      index: true,
    },
    vocabularyProgress: [vocabularyProgressSchema],
    overallProgress: {
      totalItems: { type: Number, default: 0 },
      masteredItems: { type: Number, default: 0 },
      inProgressItems: { type: Number, default: 0 },
      notStartedItems: { type: Number, default: 0 },
    },
    totalExercisesCompleted: {
      type: Number,
      default: 0,
    },
    totalTimeSpentMinutes: {
      type: Number,
      default: 0,
    },
    lastPracticeAt: {
      type: Date,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    // Rank system metrics (cumulative across lists for this user)
    rankMetrics: {
      vocabGamesPlayed: {
        type: Number,
        default: 0,
        comment: "Cumulative number of vocabulary games/practice sessions completed"
      },
      readingWordsRead: {
        type: Number,
        default: 0,
        comment: "Cumulative number of words read across all reading exercises"
      },
      speakingWordsProduced: {
        type: Number,
        default: 0,
        comment: "Cumulative number of words produced by user in speaking practice"
      }
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient querying
userListProgressSchema.index({ userId: 1, listId: 1 }, { unique: true });
userListProgressSchema.index({ listId: 1, userId: 1 });

// Add shared progress tracking methods
Object.assign(userListProgressSchema.methods, progressTrackingMethods);

const UserListProgress = mongoose.model("UserListProgress", userListProgressSchema);

export default UserListProgress;
