/**
 * Example Integration: Exercise Scoring with StudentAssignmentProgress
 * 
 * This file demonstrates how to integrate the exercise scoring system
 * with the existing StudentAssignmentProgress model to select optimal
 * exercises during practice sessions.
 */

import {
  getBestExerciseForItem,
  scoreExerciseForItem,
  createDefaultSkillWeights,
  createDefaultStudentPrefs,
  EXERCISE_TYPES
} from './exerciseScoring.js';
import StudentAssignmentProgress from '../models/assignments/StudentAssignmentProgress.js';

/**
 * Calculate proficiency for a skill based on exercise performance history
 * 
 * @param {Object} vocabProgress - Vocabulary progress object from StudentAssignmentProgress
 * @param {string} skill - Skill to calculate proficiency for
 * @returns {number} Proficiency value between 0 and 1
 */
function calculateSkillProficiency(vocabProgress, skill) {
  if (!vocabProgress || vocabProgress.attemptsCount === 0) {
    return 0; // No data = beginner
  }
  
  // Map exercise types to skills they train
  const exerciseToSkillsMap = {
    read_translate: ['meaning', 'read', 'listen'],
    listen_translate: ['meaning', 'listen'],
    repeat_after_me: ['listen', 'speak'],
    translate_speak: ['recall', 'speak'],
    read_out_loud: ['read', 'speak'],
    translate_write: ['recall', 'write'],
    transcribe: ['listen', 'write']
  };
  
  let totalAttempts = 0;
  let correctAttempts = 0;
  
  // Aggregate performance from all exercise types that train this skill
  if (vocabProgress.exerciseTypePerformance) {
    for (const [exerciseType, performance] of vocabProgress.exerciseTypePerformance.entries()) {
      const trainedSkills = exerciseToSkillsMap[exerciseType] || [];
      
      if (trainedSkills.includes(skill)) {
        totalAttempts += performance.attempts;
        correctAttempts += performance.correct;
      }
    }
  }
  
  if (totalAttempts === 0) {
    return 0;
  }
  
  // Calculate proficiency as accuracy
  const accuracy = correctAttempts / totalAttempts;
  
  // Apply a learning curve - early successes shouldn't immediately indicate mastery
  // Require more attempts to reach higher proficiency
  const confidenceFactor = Math.min(totalAttempts / 10, 1); // Max confidence at 10 attempts
  
  return accuracy * confidenceFactor;
}

/**
 * Build complete proficiency profile for a vocabulary item
 * 
 * @param {Object} vocabProgress - Vocabulary progress object
 * @returns {Object} Proficiency object with all skills
 */
export function buildProficiencyProfile(vocabProgress) {
  return {
    meaning: calculateSkillProficiency(vocabProgress, 'meaning'),
    recall: calculateSkillProficiency(vocabProgress, 'recall'),
    listen: calculateSkillProficiency(vocabProgress, 'listen'),
    read: calculateSkillProficiency(vocabProgress, 'read'),
    speak: calculateSkillProficiency(vocabProgress, 'speak'),
    write: calculateSkillProficiency(vocabProgress, 'write')
  };
}

/**
 * Determine current learning stage for a specific vocabulary item
 * 
 * @param {Object} vocabProgress - Vocabulary progress object for a single item
 * @returns {number} Stage number (1, 2, or 3)
 */
export function determineVocabItemStage(vocabProgress) {
  if (!vocabProgress || vocabProgress.attemptsCount === 0) {
    return 1; // Not started = Stage 1
  }
  
  const accuracy = vocabProgress.correctCount / vocabProgress.attemptsCount;
  const attempts = vocabProgress.attemptsCount;
  
  // Stage 1: Beginner - low accuracy or few attempts
  // Less than 60% accuracy, or fewer than 5 attempts
  if (accuracy < 0.6 || attempts < 5) {
    return 1;
  }
  
  // Stage 3: Advanced - high accuracy with good confidence
  // 80%+ accuracy with 8+ attempts, or mastered status
  if ((accuracy >= 0.8 && attempts >= 8) || vocabProgress.status === 'mastered') {
    return 3;
  }
  
  // Stage 2: Intermediate - decent performance, building confidence
  return 2;
}

/**
 * Determine current learning stage based on overall progress
 * (Kept for backward compatibility, but prefer determineVocabItemStage)
 * 
 * @param {Object} progress - StudentAssignmentProgress document
 * @returns {number} Stage number (1, 2, or 3)
 */
export function determineStudentStage(progress) {
  const { totalItems, masteredItems, inProgressItems } = progress.overallProgress;
  
  if (totalItems === 0) return 1;
  
  const masteredRatio = masteredItems / totalItems;
  const startedRatio = (masteredItems + inProgressItems) / totalItems;
  
  // Stage 1: Just starting (< 30% mastered)
  if (masteredRatio < 0.3) {
    return 1;
  }
  
  // Stage 3: Advanced (> 60% mastered)
  if (masteredRatio > 0.6) {
    return 3;
  }
  
  // Stage 2: Intermediate
  return 2;
}

/**
 * Get the next best exercise for a specific vocabulary item
 * 
 * @param {string} studentId - Student's user ID
 * @param {string} assignmentId - Assignment ID
 * @param {string} vocabularyItemId - Vocabulary item ID
 * @param {Object} options - Optional parameters
 * @returns {Promise<Object>} Recommended exercise info
 */
export async function getNextExerciseForVocabItem(
  studentId,
  assignmentId,
  vocabularyItemId,
  options = {}
) {
  // Fetch student progress
  const progress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  if (!progress) {
    throw new Error('Student assignment progress not found');
  }
  
  // Find specific vocabulary item progress
  let vocabProgress = progress.vocabularyProgress.find(
    vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
  );
  
  // If item hasn't been practiced yet, initialize with zeros
  if (!vocabProgress) {
    vocabProgress = {
      vocabularyItemId,
      status: 'not_started',
      attemptsCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      exerciseTypePerformance: new Map()
    };
  }
  
  // Build proficiency profile
  const proficiency = buildProficiencyProfile(vocabProgress);
  
  // Determine current stage for THIS vocabulary item
  const currentStage = determineVocabItemStage(vocabProgress);
  
  // Get skill weights and student preferences
  const skillWeights = options.skillWeights || createDefaultSkillWeights();
  const studentSkillPrefs = options.studentSkillPrefs || createDefaultStudentPrefs();
  
  // Get best exercise
  const result = getBestExerciseForItem({
    proficiency,
    currentStage,
    skillWeights,
    studentSkillPrefs,
    availableExercises: options.availableExercises
  });
  
  return {
    vocabularyItemId,
    recommendedExercise: result.bestExercise,
    score: result.bestScore,
    allScores: result.allScores,
    proficiency,
    currentStage,
    vocabStatus: vocabProgress.status
  };
}

/**
 * Get a batch of next exercises for multiple vocabulary items
 * Useful for preparing a practice session
 * 
 * @param {string} studentId 
 * @param {string} assignmentId 
 * @param {Array<string>} vocabularyItemIds 
 * @param {Object} options 
 * @returns {Promise<Array>}
 */
export async function getNextExercisesForItems(
  studentId,
  assignmentId,
  vocabularyItemIds,
  options = {}
) {
  const recommendations = [];
  
  for (const vocabItemId of vocabularyItemIds) {
    try {
      const recommendation = await getNextExerciseForVocabItem(
        studentId,
        assignmentId,
        vocabItemId,
        options
      );
      recommendations.push(recommendation);
    } catch (error) {
      console.error(`Error getting exercise for vocab item ${vocabItemId}:`, error);
      // Continue with other items
    }
  }
  
  return recommendations;
}

/**
 * Select next vocabulary items to practice based on priority
 * Prioritizes items that need more work
 * 
 * @param {Object} progress - StudentAssignmentProgress document
 * @param {number} count - Number of items to select
 * @returns {Array<string>} Array of vocabulary item IDs
 */
export function selectVocabularyItemsForPractice(progress, count = 5) {
  if (!progress.vocabularyProgress || progress.vocabularyProgress.length === 0) {
    return [];
  }
  
  // Score each vocabulary item by priority
  const scoredItems = progress.vocabularyProgress.map(vp => {
    let priority = 0;
    
    // Higher priority for not started items
    if (vp.status === 'not_started') {
      priority += 100;
    }
    
    // Higher priority for in-progress items
    if (vp.status === 'in_progress') {
      priority += 50;
    }
    
    // Lower accuracy = higher priority
    if (vp.attemptsCount > 0) {
      const accuracy = vp.correctCount / vp.attemptsCount;
      priority += (1 - accuracy) * 30;
    }
    
    // Items not practiced recently get higher priority
    if (vp.lastAttemptAt) {
      const hoursSinceLastAttempt = 
        (Date.now() - vp.lastAttemptAt.getTime()) / (1000 * 60 * 60);
      priority += Math.min(hoursSinceLastAttempt, 48); // Cap at 48 hours
    } else {
      priority += 48; // Never practiced = max recency priority
    }
    
    // Slight random factor to add variety
    priority += Math.random() * 5;
    
    return {
      vocabularyItemId: vp.vocabularyItemId,
      priority
    };
  });
  
  // Sort by priority (highest first) and take top N
  scoredItems.sort((a, b) => b.priority - a.priority);
  
  return scoredItems
    .slice(0, count)
    .map(item => item.vocabularyItemId.toString());
}

/**
 * Complete example: Create a practice session
 * 
 * @param {string} studentId 
 * @param {string} assignmentId 
 * @param {Object} options 
 * @returns {Promise<Object>} Practice session with exercises
 */
export async function createPracticeSession(
  studentId,
  assignmentId,
  options = {}
) {
  const {
    itemCount = 5,
    skillWeights,
    studentSkillPrefs
  } = options;
  
  // Fetch progress
  const progress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  if (!progress) {
    throw new Error('Student assignment progress not found');
  }
  
  // Select vocabulary items to practice
  const vocabularyItemIds = selectVocabularyItemsForPractice(progress, itemCount);
  
  if (vocabularyItemIds.length === 0) {
    return {
      studentId,
      assignmentId,
      exercises: [],
      message: 'No vocabulary items available for practice'
    };
  }
  
  // Get recommended exercises for each item
  const exercises = await getNextExercisesForItems(
    studentId,
    assignmentId,
    vocabularyItemIds,
    { skillWeights, studentSkillPrefs }
  );
  
  // Determine session stage
  const sessionStage = determineStudentStage(progress);
  
  return {
    studentId,
    assignmentId,
    sessionStage,
    exercises: exercises.map(ex => ({
      vocabularyItemId: ex.vocabularyItemId,
      exerciseType: ex.recommendedExercise,
      expectedDifficulty: ex.score,
      currentStatus: ex.vocabStatus
    })),
    overallProgress: progress.overallProgress
  };
}

// ============================================================================
// EXAMPLE USAGE
// ============================================================================

/**
 * Example 1: Get next exercise for a single vocabulary item
 */
async function example1() {
  const recommendation = await getNextExerciseForVocabItem(
    '507f1f77bcf86cd799439011', // studentId
    '507f1f77bcf86cd799439012', // assignmentId
    '507f1f77bcf86cd799439013'  // vocabularyItemId
  );
  
  console.log('Recommended exercise:', recommendation.recommendedExercise);
  console.log('Proficiency:', recommendation.proficiency);
  console.log('Current stage:', recommendation.currentStage);
}

/**
 * Example 2: Create a practice session with custom preferences
 */
async function example2() {
  // Student prefers listening and speaking over writing
  const studentPrefs = createDefaultStudentPrefs();
  studentPrefs.listen = 1.3;
  studentPrefs.speak = 1.3;
  studentPrefs.write = 0.6;
  
  const session = await createPracticeSession(
    '507f1f77bcf86cd799439011', // studentId
    '507f1f77bcf86cd799439012', // assignmentId
    {
      itemCount: 10,
      studentSkillPrefs: studentPrefs
    }
  );
  
  console.log('Practice session created:');
  console.log('Stage:', session.sessionStage);
  console.log('Exercises:', session.exercises);
}

/**
 * Example 3: Emphasize speaking in a conversation-focused curriculum
 */
async function example3() {
  const skillWeights = createDefaultSkillWeights();
  skillWeights.speak = 2.0;  // Double emphasis on speaking
  skillWeights.listen = 1.5; // Increased emphasis on listening
  
  const session = await createPracticeSession(
    '507f1f77bcf86cd799439011',
    '507f1f77bcf86cd799439012',
    { skillWeights, itemCount: 8 }
  );
  
  // Session will favor speaking/listening exercises
  console.log('Conversation-focused session:', session);
}

export default {
  buildProficiencyProfile,
  determineVocabItemStage,
  determineStudentStage,
  getNextExerciseForVocabItem,
  getNextExercisesForItems,
  selectVocabularyItemsForPractice,
  createPracticeSession
};
