import mongoose from "mongoose";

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

const StudentAssignmentProgress = mongoose.model(
  "StudentAssignmentProgress",
  studentAssignmentProgressSchema
);

export default StudentAssignmentProgress;
