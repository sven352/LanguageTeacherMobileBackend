import mongoose from "mongoose";

/**
 * Schema to track individual reading exercise attempts and progress
 */
const readingExerciseAttemptSchema = new mongoose.Schema({
  attemptId: {
    type: String,
    required: true,
  },
  startedAt: {
    type: Date,
    required: true,
  },
  completedAt: {
    type: Date,
  },
  textGenerated: {
    type: String,
    required: true,
  },
  textLength: {
    type: Number,
    required: true,
  },
  difficultyLevel: {
    type: Number,
    default: 1,
    min: 1,
    max: 5,
    comment: "Difficulty level from 1 (easiest) to 5 (hardest)"
  },
  vocabularyUsedIds: [{
    type: mongoose.Schema.Types.ObjectId,
    comment: "Vocabulary items that were used in the generated text"
  }],
  wordsExplained: {
    type: Number,
    default: 0,
    comment: "Number of words student clicked to explain"
  },
  sentencesTranslated: {
    type: Number,
    default: 0,
    comment: "Number of sentences student requested translation for"
  },
  audioRequestsCount: {
    type: Number,
    default: 0,
    comment: "Number of times student requested sentence pronunciation"
  },
  comprehensionScore: {
    type: Number,
    min: 0,
    max: 100,
    comment: "Score from the comprehension chat (0-100)"
  },
  comprehensionTurnCount: {
    type: Number,
    default: 0,
    comment: "Number of turns in the comprehension chat"
  },
  completed: {
    type: Boolean,
    default: false,
  },
  timeSpentSeconds: {
    type: Number,
    comment: "Total time spent on this attempt in seconds"
  }
}, { _id: false, timestamps: true });

/**
 * Schema to track student's overall reading exercise progress for an assignment
 */
const readingExerciseProgressSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Assignment",
    required: true,
  },
  attempts: [readingExerciseAttemptSchema],
  currentDifficultyLevel: {
    type: Number,
    default: 1,
    min: 1,
    max: 5,
    comment: "Current difficulty level for next exercise"
  },
  successfulAttemptsCount: {
    type: Number,
    default: 0,
    comment: "Number of successfully completed attempts"
  },
  averageComprehensionScore: {
    type: Number,
    default: 0,
    comment: "Average score across all attempts"
  },
  lastAttemptAt: {
    type: Date,
  },
  // Pre-generated reading exercise ready for next session
  preGenerated: {
    readingText: {
      type: String,
      comment: "Pre-generated reading text for next attempt"
    },
    questions: [{
      id: String,
      question: String,
      relatedSectionIndex: Number
    }],
    difficultyLevel: {
      type: Number,
      min: 1,
      max: 5,
      comment: "Difficulty level of pre-generated content"
    },
    vocabularyUsedIds: [{
      type: mongoose.Schema.Types.ObjectId,
      comment: "Vocabulary items used in pre-generated text"
    }],
    generatedAt: {
      type: Date,
      comment: "When this content was pre-generated"
    }
  },
}, {
  timestamps: true,
});

// Indexes for efficient queries
readingExerciseProgressSchema.index({ studentId: 1, assignmentId: 1 }, { unique: true });
readingExerciseProgressSchema.index({ assignmentId: 1 });

/**
 * Method to start a new reading exercise attempt
 */
readingExerciseProgressSchema.methods.startAttempt = function(textGenerated, difficultyLevel, vocabularyUsedIds) {
  const attemptId = `reading-${Date.now()}-${this.studentId}`;
  
  const newAttempt = {
    attemptId,
    startedAt: new Date(),
    textGenerated,
    textLength: textGenerated.split(/\s+/).length,
    difficultyLevel,
    vocabularyUsedIds,
    wordsExplained: 0,
    sentencesTranslated: 0,
    audioRequestsCount: 0,
    comprehensionTurnCount: 0,
    completed: false,
  };
  
  this.attempts.push(newAttempt);
  return attemptId;
};

/**
 * Method to complete a reading exercise attempt
 */
readingExerciseProgressSchema.methods.completeAttempt = function(
  attemptId,
  comprehensionScore,
  comprehensionTurnCount,
  timeSpentSeconds
) {
  const attempt = this.attempts.find(a => a.attemptId === attemptId);
  if (!attempt) {
    throw new Error(`Attempt ${attemptId} not found`);
  }
  
  attempt.completed = true;
  attempt.completedAt = new Date();
  attempt.comprehensionScore = comprehensionScore;
  attempt.comprehensionTurnCount = comprehensionTurnCount;
  attempt.timeSpentSeconds = timeSpentSeconds;
  
  // Update overall stats
  const completedAttempts = this.attempts.filter(a => a.completed);
  this.successfulAttemptsCount = completedAttempts.length;
  
  // Calculate average comprehension score
  const totalScore = completedAttempts.reduce((sum, a) => sum + (a.comprehensionScore || 0), 0);
  this.averageComprehensionScore = completedAttempts.length > 0 
    ? Math.round(totalScore / completedAttempts.length) 
    : 0;
  
  this.lastAttemptAt = new Date();
  
  // Adjust difficulty for next attempt
  this.adjustDifficulty(comprehensionScore);
};

/**
 * Method to track interaction during reading
 */
readingExerciseProgressSchema.methods.trackInteraction = function(attemptId, interactionType) {
  const attempt = this.attempts.find(a => a.attemptId === attemptId);
  if (!attempt) {
    throw new Error(`Attempt ${attemptId} not found`);
  }
  
  switch (interactionType) {
    case 'wordExplained':
      attempt.wordsExplained += 1;
      break;
    case 'sentenceTranslated':
      attempt.sentencesTranslated += 1;
      break;
    case 'audioRequested':
      attempt.audioRequestsCount += 1;
      break;
  }
};

/**
 * Method to adjust difficulty based on performance
 */
readingExerciseProgressSchema.methods.adjustDifficulty = function(comprehensionScore) {
  const recentAttempts = this.attempts
    .filter(a => a.completed)
    .slice(-3); // Look at last 3 attempts
  
  if (recentAttempts.length === 0) return;
  
  const avgScore = recentAttempts.reduce((sum, a) => sum + (a.comprehensionScore || 0), 0) / recentAttempts.length;
  
  // Increase difficulty if student is doing well
  if (avgScore >= 85 && this.currentDifficultyLevel < 5) {
    this.currentDifficultyLevel += 1;
  }
  // Decrease difficulty if student is struggling
  else if (avgScore < 60 && this.currentDifficultyLevel > 1) {
    this.currentDifficultyLevel -= 1;
  }
};

/**
 * Static method to get or create progress document
 */
readingExerciseProgressSchema.statics.getOrCreate = async function(studentId, assignmentId) {
  let progress = await this.findOne({ studentId, assignmentId });
  
  if (!progress) {
    progress = await this.create({
      studentId,
      assignmentId,
      attempts: [],
      currentDifficultyLevel: 1,
      successfulAttemptsCount: 0,
      averageComprehensionScore: 0,
    });
  }
  
  return progress;
};

/**
 * Method to store pre-generated reading exercise
 */
readingExerciseProgressSchema.methods.storePreGenerated = function(
  readingText,
  questions,
  difficultyLevel,
  vocabularyUsedIds
) {
  this.preGenerated = {
    readingText,
    questions,
    difficultyLevel,
    vocabularyUsedIds,
    generatedAt: new Date()
  };
};

/**
 * Method to check if pre-generated content is available and valid
 */
readingExerciseProgressSchema.methods.hasValidPreGenerated = function() {
  if (!this.preGenerated || !this.preGenerated.readingText) {
    return false;
  }
  
  // Check if questions exist and are not empty
  if (!this.preGenerated.questions || this.preGenerated.questions.length === 0) {
    return false;
  }
  
  // Check if difficulty level matches current level
  if (this.preGenerated.difficultyLevel !== this.currentDifficultyLevel) {
    return false;
  }
  
  // Optional: Check if pre-generated content is not too old (e.g., 7 days)
  const MAX_AGE_DAYS = 7;
  const generatedAt = this.preGenerated.generatedAt;
  if (generatedAt) {
    const ageInDays = (Date.now() - generatedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageInDays > MAX_AGE_DAYS) {
      return false;
    }
  }
  
  return true;
};

/**
 * Method to consume and clear pre-generated content
 */
readingExerciseProgressSchema.methods.consumePreGenerated = function() {
  const content = {
    readingText: this.preGenerated.readingText,
    questions: this.preGenerated.questions,
    difficultyLevel: this.preGenerated.difficultyLevel,
    vocabularyUsedIds: this.preGenerated.vocabularyUsedIds
  };
  
  // Clear the pre-generated content since it's being used
  this.preGenerated = undefined;
  
  return content;
};

const ReadingExerciseProgress = mongoose.model(
  "ReadingExerciseProgress",
  readingExerciseProgressSchema
);

export default ReadingExerciseProgress;
