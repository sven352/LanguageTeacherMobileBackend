/**
 * EXERCISE SCORING SYSTEM - QUICK REFERENCE
 * 
 * Quick copy-paste examples for common use cases
 */

// ============================================================================
// IMPORT
// ============================================================================

import { getBestExerciseForItem, createDefaultSkillWeights, createDefaultStudentPrefs } from './utils/exerciseScoring.js';

// ============================================================================
// BASIC USAGE
// ============================================================================

// Simplest case - just proficiency and stage
const result = getBestExerciseForItem({
  proficiency: {
    meaning: 0.3,
    recall: 0.2,
    listen: 0.4,
    read: 0.5,
    speak: 0.1,
    write: 0.1
  },
  currentStage: 1
});

console.log(result.bestExercise);  // "repeat_after_me"
console.log(result.bestScore);     // 0.72
console.log(result.allScores);     // { read_translate: 0.45, ... }

// ============================================================================
// WITH CURRICULUM EMPHASIS (e.g., conversation course)
// ============================================================================

const skillWeights = createDefaultSkillWeights();
skillWeights.speak = 2.0;   // Double emphasis on speaking
skillWeights.listen = 1.5;  // Extra emphasis on listening

const result2 = getBestExerciseForItem({
  proficiency: { meaning: 0.5, recall: 0.4, listen: 0.5, read: 0.6, speak: 0.3, write: 0.3 },
  currentStage: 2,
  skillWeights
});

// ============================================================================
// WITH STUDENT PREFERENCES
// ============================================================================

const studentPrefs = createDefaultStudentPrefs();
studentPrefs.listen = 1.3;  // Likes listening
studentPrefs.write = 0.4;   // Dislikes writing

const result3 = getBestExerciseForItem({
  proficiency: { meaning: 0.5, recall: 0.4, listen: 0.5, read: 0.6, speak: 0.3, write: 0.3 },
  currentStage: 2,
  studentSkillPrefs: studentPrefs
});

// ============================================================================
// RESTRICT AVAILABLE EXERCISES
// ============================================================================

const result4 = getBestExerciseForItem({
  proficiency: { meaning: 0.4, recall: 0.3, listen: 0.5, read: 0.4, speak: 0.2, write: 0.2 },
  currentStage: 1,
  availableExercises: ['read_translate', 'listen_translate', 'repeat_after_me']
});

// ============================================================================
// INTEGRATION WITH MODEL
// ============================================================================

import { createPracticeSession } from './utils/exerciseScoringIntegration.js';

// Create a complete practice session
const session = await createPracticeSession(
  studentId,
  assignmentId,
  {
    itemCount: 10,
    skillWeights: { speak: 2.0 },
    studentSkillPrefs: { write: 0.5 }
  }
);

console.log(session.exercises);
// [
//   { vocabularyItemId: '...', exerciseType: 'repeat_after_me', ... },
//   { vocabularyItemId: '...', exerciseType: 'translate_speak', ... },
//   ...
// ]

// ============================================================================
// CONSTANTS REFERENCE
// ============================================================================

// Skills (use these exact strings)
const SKILLS = ["meaning", "recall", "listen", "read", "speak", "write"];

// Exercise types (use these exact strings)
const EXERCISE_TYPES = [
  "read_translate",      // Stage 1
  "listen_translate",    // Stage 1
  "repeat_after_me",     // Stage 1
  "read_out_loud",       // Stage 2
  "translate_speak",     // Stage 2
  "translate_write",     // Stage 3
  "transcribe"           // Stage 3
];

// Stages
const STAGES = {
  BEGINNER: 1,      // Recognition & comprehension
  INTERMEDIATE: 2,  // Active recall & production
  ADVANCED: 3       // Complex production & transcription
};

// ============================================================================
// WEIGHTING SYSTEM
// ============================================================================

// All weights use 1.0 as neutral value
// < 1.0 = downweight (less important)
// > 1.0 = upweight (more important)

// Examples:
skillWeights.speak = 2.0;    // Twice as important
skillWeights.write = 0.5;    // Half as important
skillWeights.listen = 0.0;   // Completely ignore (not recommended)

// ============================================================================
// STAGE WEIGHT PENALTIES
// ============================================================================

// Stage weight = 1.0 (no penalty) if exerciseStage <= currentStage
// Stage weight = 0.8 (moderate)   if exerciseStage = currentStage + 1
// Stage weight = 0.5 (strong)     if exerciseStage >= currentStage + 2

// ============================================================================
// PROFICIENCY VALUES
// ============================================================================

// All proficiency values should be in range [0, 1]
// 0.0 = complete beginner (high need)
// 0.5 = intermediate
// 1.0 = mastered (no need)

// If a skill is missing from proficiency object, defaults to 0 (beginner)

// ============================================================================
// COMMON PATTERNS
// ============================================================================

// Pattern 1: Get exercise for single vocab item in assignment
import { getNextExerciseForVocabItem } from './utils/exerciseScoringIntegration.js';

const recommendation = await getNextExerciseForVocabItem(
  studentId,
  assignmentId,
  vocabularyItemId
);

// Pattern 2: Check all scores for analytics
const result5 = getBestExerciseForItem({ proficiency, currentStage: 1 });
const sortedScores = Object.entries(result5.allScores)
  .sort(([,a], [,b]) => b - a);
  
sortedScores.forEach(([exercise, score]) => {
  console.log(`${exercise}: ${score.toFixed(3)}`);
});

// Pattern 3: Create defaults for new student
const neutralWeights = createDefaultSkillWeights();  // All 1.0
const neutralPrefs = createDefaultStudentPrefs();    // All 1.0

// ============================================================================
// ERROR HANDLING
// ============================================================================

try {
  const result = getBestExerciseForItem({
    proficiency: { meaning: 0.5 },
    currentStage: 1
  });
} catch (error) {
  console.error('Scoring error:', error.message);
  // Will throw if invalid exercise type passed to scoreExerciseForItem
}

// ============================================================================
// VALIDATION
// ============================================================================

import { validateProficiency } from './utils/exerciseScoring.js';

const proficiency = { meaning: 0.5, recall: -0.1 };  // Invalid!

if (!validateProficiency(proficiency)) {
  console.error('Invalid proficiency values');
  // Fix proficiency values before using
}

// ============================================================================
// TESTING
// ============================================================================

// Run tests: npm test -- app/tests/exerciseScoring.test.js
// All tests should pass (30 tests)

// ============================================================================
// MORE EXAMPLES
// ============================================================================

// See: backend/app/utils/EXERCISE_SCORING_GUIDE.md
// See: backend/app/utils/exerciseScoringIntegration.js (bottom of file)
