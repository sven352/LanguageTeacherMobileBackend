import mongoose from "mongoose";

/**
 * Updated vocabulary item schema - now references VocabularySource collection
 * Used by Lessons, Assignments, and Lists to reference centralized vocabulary
 */
export const vocabularyItemSchema = new mongoose.Schema({
  vocabularySourceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "VocabularySource",
    required: true,
  },
  category: {
    type: String,
    enum: ["mandatory", "optional", "supplementary"],
    default: "mandatory",
  },
}, { _id: true });

/**
 * Legacy embedded vocabulary item schema 
 * Kept for compatibility during transition or specific use cases
 */
export const embeddedVocabularyItemSchema = new mongoose.Schema({
  studyLanguageText: {
    type: String,
    required: true,
  },
  studyLanguageAudio: {
    type: String,
    required: false,
  },
  translationText: {
    type: String,
    required: true,
  },
  translationAudio: {
    type: String,
    required: false,
  },
  category: {
    type: String,
    enum: ["mandatory", "optional", "supplementary"],
    default: "mandatory",
  },
  itemType: {
    type: String,
    enum: ["word", "sentence"],
    required: true,
    default: "word",
  },
  notes: {
    type: String,
    required: false,
  },
}, { _id: true });

/**
 * Shared upload schema for file attachments
 */
export const uploadSchema = new mongoose.Schema({
  uri: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ["image", "document"],
    required: true,
  },
  mimeType: {
    type: String,
    required: false,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: true });

/**
 * Spaced Repetition State schema (SM-2 algorithm)
 * Tracks when a vocabulary item should be reviewed next
 */
export const spacedRepetitionSchema = new mongoose.Schema({
  repetitions: {
    type: Number,
    default: 0,
    comment: "Number of successful reviews (quality >= 3)"
  },
  intervalDays: {
    type: Number,
    default: 0,
    comment: "Last assigned interval in days"
  },
  easeFactor: {
    type: Number,
    default: 2.5,
    comment: "SM-2 difficulty factor, starts at 2.5"
  },
  nextReviewAt: {
    type: Date,
    default: null,
    comment: "When the item becomes 'due' for review"
  },
  lastReviewAt: {
    type: Date,
    default: null,
    comment: "Timestamp of last review"
  },
  lastResultQuality: {
    type: Number,
    default: null,
    min: 0,
    max: 5,
    comment: "Last quality score (0-5)"
  },
  consecutiveFails: {
    type: Number,
    default: 0,
    comment: "Count of consecutive low-quality reviews (q < 3)"
  }
}, { _id: false });

/**
 * Schema to track individual vocabulary item progress
 * Used by both StudentAssignmentProgress and UserListProgress
 */
export const vocabularyProgressSchema = new mongoose.Schema({
  vocabularyItemId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  status: {
    type: String,
    enum: ["not_started", "in_progress", "mastered"],
    default: "not_started",
  },
  attemptsCount: {
    type: Number,
    default: 0,
  },
  correctCount: {
    type: Number,
    default: 0,
  },
  incorrectCount: {
    type: Number,
    default: 0,
  },
  lastAttemptAt: {
    type: Date,
  },
  masteredAt: {
    type: Date,
  },
  // Track performance by exercise type
  exerciseTypePerformance: {
    type: Map,
    of: new mongoose.Schema({
      attempts: { type: Number, default: 0 },
      correct: { type: Number, default: 0 },
      lastAttempt: { type: Date },
    }, { _id: false }),
    default: {},
  },
  // Spaced Repetition System state
  srs: {
    type: spacedRepetitionSchema,
    default: () => ({
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: null,
      lastReviewAt: null,
      lastResultQuality: null,
      consecutiveFails: 0
    })
  }
}, { _id: false });

/**
 * Shared methods for progress tracking models
 * Can be mixed into both StudentAssignmentProgress and UserListProgress schemas
 */
export const progressTrackingMethods = {
  /**
   * Method to update vocabulary item progress
   */
  updateVocabularyProgress: function(vocabularyItemId, isCorrect, exerciseType) {
    console.log(`[updateVocabularyProgress] vocabId: ${vocabularyItemId}, exerciseType: ${exerciseType}, isCorrect: ${isCorrect}`);
    
    const vocabProgress = this.vocabularyProgress.find(
      vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
    );

    if (!vocabProgress) {
      // Initialize if doesn't exist
      const exerciseTypePerformance = new Map();
      exerciseTypePerformance.set(exerciseType, {
        attempts: 1,
        correct: isCorrect ? 1 : 0,
        lastAttempt: new Date(),
      });
      
      this.vocabularyProgress.push({
        vocabularyItemId,
        status: "in_progress",
        attemptsCount: 1,
        correctCount: isCorrect ? 1 : 0,
        incorrectCount: isCorrect ? 0 : 1,
        lastAttemptAt: new Date(),
        exerciseTypePerformance,
      });
    } else {
      // Update existing progress
      vocabProgress.attemptsCount += 1;
      if (isCorrect) {
        vocabProgress.correctCount += 1;
      } else {
        vocabProgress.incorrectCount += 1;
      }
      vocabProgress.lastAttemptAt = new Date();

      // Update exercise type specific performance
      if (!vocabProgress.exerciseTypePerformance) {
        vocabProgress.exerciseTypePerformance = new Map();
      }
      const exercisePerf = vocabProgress.exerciseTypePerformance.get(exerciseType);
      if (exercisePerf) {
        exercisePerf.attempts += 1;
        exercisePerf.correct += isCorrect ? 1 : 0;
        exercisePerf.lastAttempt = new Date();
      } else {
        vocabProgress.exerciseTypePerformance.set(exerciseType, {
          attempts: 1,
          correct: isCorrect ? 1 : 0,
          lastAttempt: new Date(),
        });
      }

      // Check if should be marked as mastered (example: 3 correct in a row)
      if (vocabProgress.correctCount >= 3 && vocabProgress.status !== "mastered") {
        vocabProgress.status = "mastered";
        vocabProgress.masteredAt = new Date();
      } else if (vocabProgress.status === "not_started") {
        vocabProgress.status = "in_progress";
      }
    }

    // Update overall progress counts
    this.updateOverallProgress();
  },

  /**
   * Method to update overall progress stats
   */
  updateOverallProgress: function() {
    const totalItems = this.vocabularyProgress.length;
    const masteredItems = this.vocabularyProgress.filter(vp => vp.status === "mastered").length;
    const inProgressItems = this.vocabularyProgress.filter(vp => vp.status === "in_progress").length;
    const notStartedItems = this.vocabularyProgress.filter(vp => vp.status === "not_started").length;

    this.overallProgress = {
      totalItems,
      masteredItems,
      inProgressItems,
      notStartedItems,
    };

    // Mark as completed if all items are mastered
    if (totalItems > 0 && masteredItems === totalItems && !this.completedAt) {
      this.completedAt = new Date();
    }
  },

  /**
   * Method to get vocabulary items due for review (SRS)
   */
  getDueForReview: function() {
    const now = new Date();
    return this.vocabularyProgress.filter(vp => {
      return vp.srs.nextReviewAt && vp.srs.nextReviewAt <= now;
    });
  },

  /**
   * Method to update SRS state after a review
   * @param {ObjectId} vocabularyItemId - The vocabulary item ID
   * @param {Number} quality - Quality rating (0-5)
   */
  updateSRS: function(vocabularyItemId, quality) {
    const vocabProgress = this.vocabularyProgress.find(
      vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
    );

    if (!vocabProgress || !vocabProgress.srs) {
      console.error(`[updateSRS] Vocabulary item ${vocabularyItemId} not found or missing SRS state`);
      return;
    }

    const srs = vocabProgress.srs;
    srs.lastReviewAt = new Date();
    srs.lastResultQuality = quality;

    // SM-2 algorithm
    if (quality >= 3) {
      // Successful review
      srs.consecutiveFails = 0;
      
      if (srs.repetitions === 0) {
        srs.intervalDays = 1;
      } else if (srs.repetitions === 1) {
        srs.intervalDays = 6;
      } else {
        srs.intervalDays = Math.round(srs.intervalDays * srs.easeFactor);
      }
      
      srs.repetitions += 1;
      srs.easeFactor = Math.max(1.3, srs.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    } else {
      // Failed review - reset
      srs.consecutiveFails += 1;
      srs.repetitions = 0;
      srs.intervalDays = 1;
    }

    // Calculate next review date
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + srs.intervalDays);
    srs.nextReviewAt = nextReview;
  }
};
