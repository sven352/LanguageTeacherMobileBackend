import mongoose from "mongoose";

/**
 * Spaced Repetition State schema (SM-2 algorithm)
 * Tracks when a vocabulary item should be reviewed next
 */
const spacedRepetitionSchema = new mongoose.Schema({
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
 * Schema to track individual vocabulary item progress for each student in an assignment
 */
const vocabularyProgressSchema = new mongoose.Schema({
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
 * Main schema to track a student's progress on a specific assignment
 */
const studentAssignmentProgressSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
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
    // Rank system metrics (cumulative across assignments for this student)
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
studentAssignmentProgressSchema.index({ studentId: 1, assignmentId: 1 }, { unique: true });
studentAssignmentProgressSchema.index({ assignmentId: 1, studentId: 1 });

/**
 * Method to update vocabulary item progress
 */
studentAssignmentProgressSchema.methods.updateVocabularyProgress = function(
  vocabularyItemId,
  isCorrect,
  exerciseType
) {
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
      // SRS state is initialized with defaults by schema
    });
  } else {
    vocabProgress.attemptsCount += 1;
    if (isCorrect) {
      vocabProgress.correctCount += 1;
    } else {
      vocabProgress.incorrectCount += 1;
    }
    vocabProgress.lastAttemptAt = new Date();

    // Update exercise type performance
    if (!vocabProgress.exerciseTypePerformance) {
      vocabProgress.exerciseTypePerformance = new Map();
    }
    const typePerf = vocabProgress.exerciseTypePerformance.get(exerciseType) || {
      attempts: 0,
      correct: 0,
      lastAttempt: new Date(),
    };
    typePerf.attempts += 1;
    if (isCorrect) typePerf.correct += 1;
    typePerf.lastAttempt = new Date();
    vocabProgress.exerciseTypePerformance.set(exerciseType, typePerf);

    // Check if mastered (e.g., 3 consecutive correct answers)
    if (isCorrect && vocabProgress.correctCount >= 3) {
      const recentAttempts = 3; // Check last 3 attempts
      // Simple heuristic: if correctCount >= 3 and ratio is good, mark as mastered
      if (vocabProgress.correctCount / vocabProgress.attemptsCount >= 0.75) {
        vocabProgress.status = "mastered";
        if (!vocabProgress.masteredAt) {
          vocabProgress.masteredAt = new Date();
        }
      }
    } else if (vocabProgress.status === "not_started") {
      vocabProgress.status = "in_progress";
    }
  }

  this.lastPracticeAt = new Date();
  if (!this.startedAt) {
    this.startedAt = new Date();
  }
};

/**
 * Method to update SRS (Spaced Repetition System) state for a vocabulary item
 * Uses SM-2 algorithm to calculate next review interval
 */
studentAssignmentProgressSchema.methods.updateSRSState = async function(
  vocabularyItemId,
  isCorrect,
  exerciseType,
  options = {}
) {
  try {
    // Import SRS utilities (dynamic import to avoid circular dependencies)
    const { deriveQualityScore, updateSRS, initializeSRS } = await import('../../utils/spacedRepetition.js');
    
    console.log(`[updateSRSState] vocabId: ${vocabularyItemId}, exerciseType: ${exerciseType}, isCorrect: ${isCorrect}`);
    
    let vocabProgress = this.vocabularyProgress.find(
      vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
    );

    if (!vocabProgress) {
      console.warn(`[updateSRSState] Vocab progress not found for ${vocabularyItemId}, skipping SRS update`);
      return;
    }
    
    // Ensure SRS state exists
    if (!vocabProgress.srs) {
      vocabProgress.srs = initializeSRS();
    }
    
    // Log current SRS state before update
    console.log(`[updateSRSState] Current SRS state:`, {
      repetitions: vocabProgress.srs.repetitions,
      intervalDays: vocabProgress.srs.intervalDays,
      easeFactor: vocabProgress.srs.easeFactor,
      consecutiveFails: vocabProgress.srs.consecutiveFails
    });
    
    // Derive quality score from result
    const q = deriveQualityScore({
      isCorrect,
      exerciseType,
      usedHint: options.usedHint
    });
    
    console.log(`[updateSRSState] Derived quality score: ${q} for exercise ${exerciseType}`);
    
    // Update SRS state using SM-2 algorithm
    const updatedSRS = updateSRS(vocabProgress.srs, q, new Date());
    
    // Validate the updated SRS before applying
    if (!updatedSRS.nextReviewAt || isNaN(updatedSRS.nextReviewAt.getTime())) {
      console.error(`[updateSRSState] Invalid nextReviewAt generated:`, updatedSRS);
      throw new Error('Invalid nextReviewAt date generated by SRS algorithm');
    }
    
    // Apply updated state
    vocabProgress.srs.repetitions = updatedSRS.repetitions;
    vocabProgress.srs.intervalDays = updatedSRS.intervalDays;
    vocabProgress.srs.easeFactor = updatedSRS.easeFactor;
    vocabProgress.srs.nextReviewAt = updatedSRS.nextReviewAt;
    vocabProgress.srs.lastReviewAt = updatedSRS.lastReviewAt;
    vocabProgress.srs.lastResultQuality = updatedSRS.lastResultQuality;
    vocabProgress.srs.consecutiveFails = updatedSRS.consecutiveFails;
    
    console.log(`[updateSRSState] Updated SRS:`, {
      repetitions: vocabProgress.srs.repetitions,
      intervalDays: vocabProgress.srs.intervalDays,
      easeFactor: vocabProgress.srs.easeFactor.toFixed(2),
      nextReviewAt: vocabProgress.srs.nextReviewAt,
      nextReviewAtValid: !isNaN(vocabProgress.srs.nextReviewAt.getTime())
    });
  } catch (error) {
    console.error(`[updateSRSState] Error updating SRS state:`, error);
    throw error;
  }
};

/**
 * Method to recalculate overall progress
 */
studentAssignmentProgressSchema.methods.recalculateOverallProgress = function() {
  const total = this.vocabularyProgress.length;
  const mastered = this.vocabularyProgress.filter(vp => vp.status === "mastered").length;
  const inProgress = this.vocabularyProgress.filter(vp => vp.status === "in_progress").length;
  const notStarted = this.vocabularyProgress.filter(vp => vp.status === "not_started").length;

  this.overallProgress = {
    totalItems: total,
    masteredItems: mastered,
    inProgressItems: inProgress,
    notStartedItems: notStarted,
  };

  // Check if assignment is completed
  if (mastered === total && total > 0 && !this.completedAt) {
    this.completedAt = new Date();
  }
};

/**
 * Method to increment vocabulary games played
 */
/**
 * Method to increment vocabulary games played
 * @param {number} sessionSize - Number of exercises completed in this session (default: 1)
 */
studentAssignmentProgressSchema.methods.incrementVocabGames = function(sessionSize = 1) {
  if (!this.rankMetrics) {
    this.rankMetrics = {
      vocabGamesPlayed: 0,
      readingWordsRead: 0,
      speakingWordsProduced: 0
    };
  }
  this.rankMetrics.vocabGamesPlayed += sessionSize;
  console.log(`[incrementVocabGames] Added ${sessionSize} exercises, new count: ${this.rankMetrics.vocabGamesPlayed}`);
};

/**
 * Method to add words read
 * @param {number} wordCount - Number of words to add
 */
studentAssignmentProgressSchema.methods.addReadingWords = function(wordCount) {
  if (!this.rankMetrics) {
    this.rankMetrics = {
      vocabGamesPlayed: 0,
      readingWordsRead: 0,
      speakingWordsProduced: 0
    };
  }
  this.rankMetrics.readingWordsRead += wordCount;
  console.log(`[addReadingWords] Added ${wordCount} words. New total: ${this.rankMetrics.readingWordsRead}`);
};

/**
 * Method to add words produced in speaking practice
 * @param {number} wordCount - Number of words to add
 */
studentAssignmentProgressSchema.methods.addSpeakingWords = function(wordCount) {
  if (!this.rankMetrics) {
    this.rankMetrics = {
      vocabGamesPlayed: 0,
      readingWordsRead: 0,
      speakingWordsProduced: 0
    };
  }
  this.rankMetrics.speakingWordsProduced += wordCount;
  console.log(`[addSpeakingWords] Added ${wordCount} words. New total: ${this.rankMetrics.speakingWordsProduced}`);
};

/**
 * Method to get rank information for all competencies
 */
studentAssignmentProgressSchema.methods.getRankInfo = async function() {
  const { getAllRankInfo } = await import('../../utils/rankSystem.js');
  
  if (!this.rankMetrics) {
    this.rankMetrics = {
      vocabGamesPlayed: 0,
      readingWordsRead: 0,
      speakingWordsProduced: 0
    };
  }
  
  return getAllRankInfo(this.rankMetrics);
};


const StudentAssignmentProgress = mongoose.model(
  "StudentAssignmentProgress",
  studentAssignmentProgressSchema
);

export default StudentAssignmentProgress;
