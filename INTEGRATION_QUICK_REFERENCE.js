/**
 * QUICK REFERENCE: Using the Exercise Scoring System
 * 
 * This file provides copy-paste examples for common use cases
 */

// ============================================================================
// 1. STARTING A PRACTICE SESSION (Frontend)
// ============================================================================

// In your React component:
const handleStartPractice = () => {
  if (!socket) return;
  
  socket.emit("startPracticeSession", {
    assignmentId: "507f1f77bcf86cd799439011",
    selectedVocabularyIds: ["507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013"]
  });
};

// Listen for exercises:
socket.on("exercises", (data) => {
  const { exercises, sessionId, assignmentId } = data;
  // exercises is an array of exercise objects
  // Each has: vocabularyItemId, exerciseType, task, inputModality, outputModality, etc.
});

// ============================================================================
// 2. EXERCISE STRUCTURE (What you'll receive)
// ============================================================================

const exampleExercise = {
  vocabularyItemId: "507f1f77bcf86cd799439012",
  exercise_session_id: "session-1638360000000",
  exerciseType: "listen_translate",  // ← The scored exercise type
  task: "translateWord",
  question: null,  // null for audio-only
  answer: "hello",
  audio: "data:audio/mpeg;base64,...",
  inputModality: "audio",
  outputModality: "choices",
  answerOptions: ["hello", "goodbye", "thank you", "please"],
  from: "fr",
  to: "en"
};

// ============================================================================
// 3. EVALUATING ANSWERS (Frontend)
// ============================================================================

const evaluateAnswer = () => {
  socket.emit("evaluateAssignmentAnswer", {
    exerciseId: exercise._id,
    exerciseSessionId: sessionId,
    assignmentId: assignmentId,
    vocabularyItemId: exercise.vocabularyItemId,
    userAnswer: "hello",
    correctAnswer: exercise.answer,
    task: exercise.task,
    exerciseType: exercise.exerciseType,  // ← Important! Include this
    inputModality: exercise.inputModality,
    outputModality: exercise.outputModality,
    timeSpentSeconds: 15
  });
};

// Listen for evaluation result:
socket.on("evaluation", (data) => {
  const { isCorrect, feedback, progress } = data;
  // progress.overallProgress has updated stats
  // progress.vocabularyProgress has item-specific progress
});

// ============================================================================
// 4. BACKEND: CREATING EXERCISES (Socket Handler)
// ============================================================================

import SessionExerciseBuilder from '../services/SessionExerciseBuilder.js';
import StudentAssignmentProgress from '../models/assignments/StudentAssignmentProgress.js';
import Assignment from '../models/assignments/assignments.js';

socket.on("startPracticeSession", async (data) => {
  const { assignmentId, selectedVocabularyIds } = data;
  const studentId = socket.decoded._id;
  
  // Load assignment
  const assignment = await Assignment.findById(assignmentId).lean();
  
  // Filter selected vocabulary
  const selectedVocabulary = assignment.vocabulary.filter(item =>
    selectedVocabularyIds.includes(item._id.toString())
  );
  
  // Load student progress
  const studentProgress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  // Create builder with optional config
  const builder = new SessionExerciseBuilder(
    assignment.studyLanguage,
    assignment.knownLanguage,
    {
      userId: studentId,
      skillWeights: { speak: 2.0 },  // Optional
      studentSkillPrefs: {}          // Optional
    }
  );
  
  // Build exercises (scoring happens automatically)
  const exercises = await builder.buildExercises(
    selectedVocabulary,
    studentProgress
  );
  
  // Emit to frontend
  socket.emit("exercises", { exercises });
});

// ============================================================================
// 5. CUSTOMIZING SKILL WEIGHTS
// ============================================================================

// Example: Conversation-focused course
const conversationWeights = {
  speak: 2.0,    // Double importance
  listen: 1.5,   // 50% more important
  write: 0.5     // Half importance
};

const builder = new SessionExerciseBuilder('fr', 'en', { 
  userId: studentId,
  skillWeights: conversationWeights
});

// Example: Writing-focused course
const writingWeights = {
  write: 2.0,
  read: 1.5,
  speak: 0.7
};

// ============================================================================
// 6. EXERCISE TYPE REFERENCE
// ============================================================================

const EXERCISE_TYPES = {
  // Stage 1 - Comprehension
  READ_TRANSLATE: {
    id: 'read_translate',
    input: 'text',           // Shows foreign text
    output: 'choices',       // Multiple choice
    skills: ['meaning', 'read', 'listen']
  },
  LISTEN_TRANSLATE: {
    id: 'listen_translate',
    input: 'audio',          // Audio only
    output: 'choices',       // Multiple choice
    skills: ['meaning', 'listen']
  },
  REPEAT_AFTER_ME: {
    id: 'repeat_after_me',
    input: 'audio',          // Hear foreign audio
    output: 'audio',         // Record foreign audio
    skills: ['listen', 'speak']
  },
  
  // Stage 2 - Production
  TRANSLATE_SPEAK: {
    id: 'translate_speak',
    input: 'text',           // Native text
    output: 'audio',         // Speak in foreign language
    skills: ['recall', 'speak']
  },
  READ_OUT_LOUD: {
    id: 'read_out_loud',
    input: 'text',           // Foreign text
    output: 'audio',         // Read it aloud
    skills: ['read', 'speak']
  },
  
  // Stage 3 - Advanced
  TRANSLATE_WRITE: {
    id: 'translate_write',
    input: 'text',           // Native text
    output: 'keyboard',      // Type foreign text
    skills: ['recall', 'write']
  },
  TRANSCRIBE: {
    id: 'transcribe',
    input: 'audio',          // Foreign audio
    output: 'keyboard',      // Type what you hear
    skills: ['listen', 'write']
  }
};

// ============================================================================
// 7. ACCESSING PROFICIENCY DATA
// ============================================================================

// Get proficiency for a specific vocabulary item
const getItemProficiency = async (studentId, assignmentId, vocabularyItemId) => {
  const progress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  const vocabProgress = progress.vocabularyProgress.find(
    vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
  );
  
  if (!vocabProgress) {
    return null;  // Not practiced yet
  }
  
  return {
    status: vocabProgress.status,  // "not_started" | "in_progress" | "mastered"
    attempts: vocabProgress.attemptsCount,
    correctCount: vocabProgress.correctCount,
    accuracy: vocabProgress.correctCount / vocabProgress.attemptsCount,
    exerciseTypePerformance: vocabProgress.exerciseTypePerformance,
    lastAttempt: vocabProgress.lastAttemptAt,
    masteredAt: vocabProgress.masteredAt
  };
};

// ============================================================================
// 8. MANUALLY SCORING AN EXERCISE (if needed)
// ============================================================================

import { getBestExerciseForItem } from '../utils/exerciseScoring.js';
import { buildProficiencyProfile } from '../utils/exerciseScoringIntegration.js';

// Get proficiency from progress data
const vocabProgress = /* ... get from StudentAssignmentProgress ... */;
const proficiency = buildProficiencyProfile(vocabProgress);

// Score and get best exercise
const { bestExercise, allScores } = getBestExerciseForItem({
  proficiency,
  currentStage: 2,
  skillWeights: { speak: 2.0 },
  studentSkillPrefs: {}
});

console.log('Best exercise:', bestExercise);
console.log('All scores:', allScores);
// Output:
// Best exercise: translate_speak
// All scores: {
//   read_translate: 0.23,
//   listen_translate: 0.21,
//   repeat_after_me: 0.35,
//   translate_speak: 0.52,  ← highest
//   read_out_loud: 0.48,
//   translate_write: 0.15,
//   transcribe: 0.12
// }

// ============================================================================
// 9. STAGE DETERMINATION
// ============================================================================

import { determineStudentStage } from '../utils/exerciseScoringIntegration.js';

const progress = await StudentAssignmentProgress.findOne({ studentId, assignmentId });
const currentStage = determineStudentStage(progress);

// Returns:
// 1 = Beginner (< 30% mastered)
// 2 = Intermediate (30-60% mastered)
// 3 = Advanced (> 60% mastered)

// ============================================================================
// 10. DEBUGGING / LOGGING
// ============================================================================

// Enable detailed logging
console.log('[SessionExerciseBuilder] Building exercises...');

// Log proficiency
console.log('Proficiency:', {
  meaning: 0.7,
  recall: 0.5,
  listen: 0.8,
  read: 0.6,
  speak: 0.2,  // ← weak skill
  write: 0.3
});

// Log selected exercise
console.log('Selected exercise:', {
  type: 'translate_speak',  // Targets weak speaking
  reason: 'High speaking need × appropriate stage'
});

// ============================================================================
// 11. TESTING
// ============================================================================

// Run all tests
// npm test -- app/tests/exerciseScoring.test.js
// npm test -- app/tests/sessionExerciseBuilder.test.js

// Test specific scenario
import { testSessionBuilderManually } from '../tests/sessionExerciseBuilder.test.js';
testSessionBuilderManually();

// ============================================================================
// 12. COMMON PATTERNS
// ============================================================================

// Pattern: Get next exercise recommendations
const getRecommendations = async (studentId, assignmentId) => {
  const progress = await StudentAssignmentProgress.findOne({ studentId, assignmentId });
  const assignment = await Assignment.findById(assignmentId);
  
  const builder = new SessionExerciseBuilder(
    assignment.studyLanguage,
    assignment.knownLanguage,
    { userId: studentId }
  );
  
  // Get recommendations for first 5 weakest items
  const weakItems = assignment.vocabulary
    .slice(0, 5)
    .filter(item => {
      const vp = progress.vocabularyProgress.find(
        p => p.vocabularyItemId.toString() === item._id.toString()
      );
      return !vp || vp.status !== 'mastered';
    });
  
  return await builder.buildExercises(weakItems, progress);
};

// Pattern: Filter by exercise type
const getListeningExercises = async (studentId, assignmentId) => {
  const exercises = await /* ... generate exercises ... */;
  
  return exercises.filter(ex =>
    ['listen_translate', 'transcribe', 'repeat_after_me'].includes(ex.exerciseType)
  );
};

// Pattern: Balance exercise types
const balanceExercises = (exercises) => {
  const typeCount = {};
  
  return exercises.filter(ex => {
    const count = typeCount[ex.exerciseType] || 0;
    if (count >= 2) return false;  // Max 2 per type
    typeCount[ex.exerciseType] = count + 1;
    return true;
  });
};

// ============================================================================
// 13. ERROR HANDLING
// ============================================================================

try {
  const exercises = await builder.buildExercises(vocabulary, progress);
  
  if (!exercises || exercises.length === 0) {
    throw new Error('No exercises generated');
  }
  
  socket.emit("exercises", { exercises });
  
} catch (error) {
  console.error('[startPracticeSession] Error:', error);
  socket.emit("practiceSessionError", { 
    message: error.message || "Failed to generate exercises"
  });
}

// ============================================================================
// DONE!
// ============================================================================

// For more details, see:
// - backend/app/utils/EXERCISE_SCORING_GUIDE.md
// - backend/EXERCISE_SCORING_INTEGRATION_COMPLETE.md
// - backend/app/utils/exerciseScoringQuickReference.js
