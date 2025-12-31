import mongoose from "mongoose";

/**
 * Schema to track individual reading exercise attempts for list practice
 */
const listReadingAttemptSchema = new mongoose.Schema({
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
    default: 3,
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
  },
  sentencesTranslated: {
    type: Number,
    default: 0,
  },
  audioRequestsCount: {
    type: Number,
    default: 0,
  },
  comprehensionScore: {
    type: Number,
    min: 0,
    max: 100,
  },
  comprehensionTurnCount: {
    type: Number,
    default: 0,
  },
  completed: {
    type: Boolean,
    default: false,
  },
  timeSpentSeconds: {
    type: Number,
  }
}, { _id: false, timestamps: true });

/**
 * Schema to track user's overall reading exercise progress for a list
 */
const listReadingProgressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  listId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "List",
    required: true,
  },
  attempts: [listReadingAttemptSchema],
  currentDifficultyLevel: {
    type: Number,
    default: 3, // Start at intermediate level for user lists
    min: 1,
    max: 5,
  },
  successfulAttemptsCount: {
    type: Number,
    default: 0,
  },
  averageComprehensionScore: {
    type: Number,
    default: 0,
  },
  lastAttemptAt: {
    type: Date,
  },
  // Pre-generated reading exercise ready for next session
  preGenerated: {
    readingText: {
      type: String,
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
    },
    vocabularyUsedIds: [{
      type: mongoose.Schema.Types.ObjectId,
    }],
    generatedAt: {
      type: Date,
    }
  },
}, {
  timestamps: true,
});

// Indexes for efficient queries
listReadingProgressSchema.index({ userId: 1, listId: 1 }, { unique: true });
listReadingProgressSchema.index({ listId: 1 });

/**
 * Method to start a new reading exercise attempt
 */
listReadingProgressSchema.methods.startAttempt = function(textGenerated, difficultyLevel, vocabularyUsedIds) {
  const attemptId = `list-reading-${Date.now()}-${this.userId}`;
  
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
listReadingProgressSchema.methods.completeAttempt = function(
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
listReadingProgressSchema.methods.trackInteraction = function(attemptId, interactionType) {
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
listReadingProgressSchema.methods.adjustDifficulty = function(comprehensionScore) {
  const recentAttempts = this.attempts
    .filter(a => a.completed)
    .slice(-3); // Look at last 3 attempts
  
  if (recentAttempts.length === 0) return;
  
  const avgScore = recentAttempts.reduce((sum, a) => sum + (a.comprehensionScore || 0), 0) / recentAttempts.length;
  
  // Increase difficulty if user is doing well
  if (avgScore >= 85 && this.currentDifficultyLevel < 5) {
    this.currentDifficultyLevel += 1;
  }
  // Decrease difficulty if user is struggling
  else if (avgScore < 60 && this.currentDifficultyLevel > 1) {
    this.currentDifficultyLevel -= 1;
  }
};

/**
 * Static method to get or create progress document
 */
listReadingProgressSchema.statics.getOrCreate = async function(userId, listId) {
  let progress = await this.findOne({ userId, listId });
  
  if (!progress) {
    progress = await this.create({
      userId,
      listId,
      attempts: [],
      currentDifficultyLevel: 3, // Start at intermediate
      successfulAttemptsCount: 0,
      averageComprehensionScore: 0,
    });
  }
  
  return progress;
};

/**
 * Method to store pre-generated reading exercise
 */
listReadingProgressSchema.methods.storePreGenerated = function(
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
listReadingProgressSchema.methods.hasValidPreGenerated = function() {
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
  
  // Check if pre-generated content is not too old (e.g., 7 days)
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
listReadingProgressSchema.methods.consumePreGenerated = function() {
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

const ListReadingProgress = mongoose.model(
  "ListReadingProgress",
  listReadingProgressSchema
);

export default ListReadingProgress;
