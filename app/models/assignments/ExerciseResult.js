import mongoose from "mongoose";

/**
 * Schema to store detailed results of individual exercise attempts
 * This is used for analytics, adaptive learning, and teacher insights
 */
const exerciseResultSchema = new mongoose.Schema(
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
      required: false,
      index: true,
    },
    listId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "List",
      required: false,
      index: true,
    },
    vocabularyItemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    exerciseSessionId: {
      type: String,
      required: true,
      index: true,
    },
    exerciseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exercise",
    },
    // Exercise details
    task: {
      type: String,
      required: true,
    },
    exerciseType: {
      type: String,
      enum: [
        "read_translate",
        "listen_translate",
        "repeat_after_me",
        "translate_speak",
        "read_out_loud",
        "translate_write",
        "transcribe"
      ],
    },
    inputModality: {
      type: String,
      required: true,
    },
    outputModality: {
      type: String,
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["easy", "intermediate", "advanced"],
    },
    // Question and answer
    questionText: {
      type: String,
    },
    correctAnswer: {
      type: String,
    },
    userAnswer: {
      type: String,
    },
    userAnswerAudio: {
      type: String,
    },
    // Result
    isCorrect: {
      type: Boolean,
      required: true,
    },
    timeSpentSeconds: {
      type: Number,
    },
    hintsUsed: {
      type: Number,
      default: 0,
    },
    attemptNumber: {
      type: Number,
      default: 1,
    },
    // Feedback
    feedback: {
      type: String,
    },
    mistakeType: {
      type: String,
      enum: ["spelling", "grammar", "vocabulary", "comprehension", "pronunciation", "other"],
    },
    // Metadata
    completedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient querying
exerciseResultSchema.index({ studentId: 1, assignmentId: 1, completedAt: -1 });
exerciseResultSchema.index({ studentId: 1, vocabularyItemId: 1, completedAt: -1 });
exerciseResultSchema.index({ exerciseSessionId: 1 });

/**
 * Static method to get student performance summary
 */
exerciseResultSchema.statics.getStudentPerformanceSummary = async function(
  studentId,
  assignmentId
) {
  return await this.aggregate([
    {
      $match: {
        studentId: new mongoose.Types.ObjectId(studentId),
        assignmentId: new mongoose.Types.ObjectId(assignmentId),
      },
    },
    {
      $group: {
        _id: {
          vocabularyItemId: "$vocabularyItemId",
          task: "$task",
        },
        totalAttempts: { $sum: 1 },
        correctAttempts: {
          $sum: { $cond: ["$isCorrect", 1, 0] },
        },
        avgTimeSpent: { $avg: "$timeSpentSeconds" },
        lastAttempt: { $max: "$completedAt" },
      },
    },
  ]);
};

/**
 * Static method to get vocabulary item performance across all students
 */
exerciseResultSchema.statics.getVocabularyItemPerformance = async function(
  assignmentId,
  vocabularyItemId
) {
  return await this.aggregate([
    {
      $match: {
        assignmentId: new mongoose.Types.ObjectId(assignmentId),
        vocabularyItemId: new mongoose.Types.ObjectId(vocabularyItemId),
      },
    },
    {
      $group: {
        _id: "$task",
        totalAttempts: { $sum: 1 },
        correctAttempts: {
          $sum: { $cond: ["$isCorrect", 1, 0] },
        },
        uniqueStudents: { $addToSet: "$studentId" },
        avgTimeSpent: { $avg: "$timeSpentSeconds" },
      },
    },
    {
      $project: {
        task: "$_id",
        totalAttempts: 1,
        correctAttempts: 1,
        studentCount: { $size: "$uniqueStudents" },
        avgTimeSpent: 1,
        successRate: {
          $multiply: [
            { $divide: ["$correctAttempts", "$totalAttempts"] },
            100,
          ],
        },
      },
    },
  ]);
};

const ExerciseResult = mongoose.model("ExerciseResult", exerciseResultSchema);

export default ExerciseResult;
