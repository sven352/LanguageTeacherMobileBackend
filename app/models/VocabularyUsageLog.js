import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';

/**
 * VocabularyUsageLog tracks vocabulary usage during chat sessions
 * Records when students use vocabulary correctly/incorrectly and when exposed to it
 */
const vocabularyUsageLogSchema = new mongoose.Schema(
  {
    studentId: {
      type: ObjectId,
      required: true,
      index: true,
    },
    assignmentId: {
      type: ObjectId,
      required: false,
      index: true,
    },
    listId: {
      type: ObjectId,
      required: false,
      index: true,
    },
    vocabularyItemId: {
      type: ObjectId,
      required: true,
    },
    sessionType: {
      type: String,
      enum: ['vocabChat', 'regularChat', 'exercise'],
      default: 'vocabChat',
    },
    usageType: {
      type: String,
      enum: ['studentUsedCorrect', 'studentUsedIncorrect', 'botExposed'],
      required: true,
    },
    skill: {
      type: String,
      enum: ['speaking', 'listening', 'reading', 'writing'],
      default: 'speaking',
    },
    messageText: {
      type: String,
      default: '',
    },
    vocabTextMatched: {
      type: String,
      default: '',
    },
    turnNumber: {
      type: Number,
      default: 0,
    },
    sessionId: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { 
    timestamps: true,
    collection: 'vocabulary_usage_logs',
  }
);

// Compound indexes for efficient queries
vocabularyUsageLogSchema.index({ studentId: 1, assignmentId: 1, vocabularyItemId: 1 });
vocabularyUsageLogSchema.index({ studentId: 1, listId: 1, vocabularyItemId: 1 });
vocabularyUsageLogSchema.index({ sessionId: 1, turnNumber: 1 });

const VocabularyUsageLog = mongoose.model('VocabularyUsageLog', vocabularyUsageLogSchema);

export default VocabularyUsageLog;
