/**
 * Exercise Scoring System
 * 
 * This module implements a scoring system to select the best exercise type
 * for a given vocabulary item based on:
 * - Current proficiency levels per skill
 * - Exercise gain matrix (how much each exercise trains each skill)
 * - Global skill weights
 * - Student skill preferences
 * - Session stage progression
 */

// ============================================================================
// CONSTANTS AND CONFIGURATION
// ============================================================================

/**
 * @typedef {"meaning" | "recall" | "listen" | "read" | "speak" | "write"} Skill
 */

/**
 * @typedef {"read_translate" | "listen_translate" | "repeat_after_me" | 
 *           "translate_speak" | "read_out_loud" | "translate_write" | "transcribe"} ExerciseId
 */

/**
 * All available skills
 */
export const SKILLS = [
  "meaning",
  "recall",
  "listen",
  "read",
  "speak",
  "write"
];

/**
 * All available exercise types
 */
export const EXERCISE_TYPES = [
  "read_translate",
  "listen_translate",
  "repeat_after_me",
  "translate_speak",
  "read_out_loud",
  "translate_write",
  "transcribe"
];

/**
 * Gain Matrix: Defines how much each exercise trains each skill.
 * Values in each row sum to 1.0.
 * 
 * @type {Record<ExerciseId, Record<Skill, number>>}
 */
export const GAIN_MATRIX = {
  read_translate: {
    meaning: 0.4,
    recall: 0.0,
    listen: 0.2,
    read: 0.4,
    speak: 0.0,
    write: 0.0
  },
  listen_translate: {
    meaning: 0.5,
    recall: 0.0,
    listen: 0.5,
    read: 0.0,
    speak: 0.0,
    write: 0.0
  },
  repeat_after_me: {
    meaning: 0.0,
    recall: 0.0,
    listen: 0.3,
    read: 0.0,
    speak: 0.7,
    write: 0.0
  },
  translate_speak: {
    meaning: 0.0,
    recall: 0.5,
    listen: 0.0,
    read: 0.0,
    speak: 0.5,
    write: 0.0
  },
  read_out_loud: {
    meaning: 0.0,
    recall: 0.0,
    listen: 0.0,
    read: 0.5,
    speak: 0.5,
    write: 0.0
  },
  translate_write: {
    meaning: 0.0,
    recall: 0.5,
    listen: 0.0,
    read: 0.0,
    speak: 0.0,
    write: 0.5
  },
  transcribe: {
    meaning: 0.0,
    recall: 0.0,
    listen: 0.5,
    read: 0.0,
    speak: 0.0,
    write: 0.5
  }
};

/**
 * Exercise Stage: Defines when each exercise should appear in progression.
 * Stage 1 = beginner, Stage 2 = intermediate, Stage 3 = advanced
 * 
 * @type {Record<ExerciseId, number>}
 */
export const EXERCISE_STAGE = {
  read_translate: 1,
  listen_translate: 1,
  repeat_after_me: 1,
  read_out_loud: 2,
  translate_speak: 2,
  translate_write: 3,
  transcribe: 3
};

// ============================================================================
// CORE FUNCTIONS
// ============================================================================

/**
 * Compute the need (learning requirement) for each skill based on current proficiency.
 * need[s] = 1 - proficiency[s]
 * 
 * @param {Record<Skill, number>} proficiency - Current proficiency per skill (0-1)
 * @returns {Record<Skill, number>} Need per skill (0-1)
 */
export function computeNeed(proficiency) {
  const need = {};
  
  for (const skill of SKILLS) {
    const prof = proficiency[skill] ?? 0; // Default to 0 if missing
    need[skill] = Math.max(0, Math.min(1, 1 - prof)); // Clamp to [0, 1]
  }
  
  return need;
}

/**
 * Compute the stage weight based on exercise stage vs current session stage.
 * Neutral value is 1.0. Future stages are penalized.
 * 
 * @param {number} exerciseStage - The stage of the exercise
 * @param {number} currentStage - The current session stage
 * @returns {number} Stage weight multiplier
 */
export function computeStageWeight(exerciseStage, currentStage) {
  const diff = exerciseStage - currentStage;
  
  if (diff <= 0) {
    // At or before current stage - no penalty
    return 1.0;
  } else if (diff === 1) {
    // One stage ahead - moderate penalty
    return 0.8;
  } else {
    // Two or more stages ahead - strong penalty
    return 0.5;
  }
}

/**
 * Score a single exercise for a vocabulary item.
 * 
 * Formula:
 * finalScore = (Σ need[s] * gain[s] * skillWeight[s] * studentPref[s]) * stageWeight
 * 
 * @param {Object} params
 * @param {ExerciseId} params.exerciseId - The exercise to score
 * @param {Record<Skill, number>} params.proficiency - Current proficiency per skill
 * @param {Record<ExerciseId, Record<Skill, number>>} [params.gainMatrix] - Optional custom gain matrix
 * @param {Record<Skill, number>} [params.skillWeights] - Global skill weights (neutral = 1)
 * @param {Record<Skill, number>} [params.studentSkillPrefs] - Student preferences (neutral = 1)
 * @param {number} params.currentStage - Current session stage
 * @param {Record<ExerciseId, number>} [params.exerciseStage] - Optional custom stage mapping
 * @returns {number} The computed score
 */
export function scoreExerciseForItem({
  exerciseId,
  proficiency,
  gainMatrix = GAIN_MATRIX,
  skillWeights = {},
  studentSkillPrefs = {},
  currentStage,
  exerciseStage = EXERCISE_STAGE
}) {
  // Validate exercise exists
  if (!gainMatrix[exerciseId]) {
    throw new Error(`Unknown exercise type: ${exerciseId}`);
  }
  
  // Compute need for each skill
  const need = computeNeed(proficiency);
  
  // Compute base score (weighted sum across all skills)
  let baseScore = 0;
  
  for (const skill of SKILLS) {
    const needValue = need[skill];
    const gain = gainMatrix[exerciseId][skill] ?? 0;
    const wSkill = skillWeights[skill] ?? 1; // Default to neutral
    const wStudent = studentSkillPrefs[skill] ?? 1; // Default to neutral
    
    baseScore += needValue * gain * wSkill * wStudent;
  }
  
  // Apply stage weight
  const stageWeight = computeStageWeight(
    exerciseStage[exerciseId],
    currentStage
  );
  
  const finalScore = baseScore * stageWeight;
  
  return finalScore;
}

/**
 * Get the best exercise for a vocabulary item.
 * Evaluates all exercises and returns the one with the highest score.
 * 
 * @param {Object} params
 * @param {Record<Skill, number>} params.proficiency - Current proficiency per skill
 * @param {Record<ExerciseId, Record<Skill, number>>} [params.gainMatrix] - Optional custom gain matrix
 * @param {Record<Skill, number>} [params.skillWeights] - Global skill weights (neutral = 1)
 * @param {Record<Skill, number>} [params.studentSkillPrefs] - Student preferences (neutral = 1)
 * @param {number} params.currentStage - Current session stage
 * @param {Record<ExerciseId, number>} [params.exerciseStage] - Optional custom stage mapping
 * @param {ExerciseId[]} [params.availableExercises] - Optional subset of exercises to consider
 * @returns {Object} Result object with bestExercise and scores
 */
export function getBestExerciseForItem({
  proficiency,
  gainMatrix = GAIN_MATRIX,
  skillWeights = {},
  studentSkillPrefs = {},
  currentStage,
  exerciseStage = EXERCISE_STAGE,
  availableExercises = EXERCISE_TYPES
}) {
  let bestExercise = null;
  let bestScore = -Infinity;
  const allScores = {};
  
  for (const exerciseId of availableExercises) {
    const score = scoreExerciseForItem({
      exerciseId,
      proficiency,
      gainMatrix,
      skillWeights,
      studentSkillPrefs,
      currentStage,
      exerciseStage
    });
    
    allScores[exerciseId] = score;
    
    // Update best if this is higher, or if tied, prefer lower stage
    if (
      score > bestScore ||
      (score === bestScore && bestExercise && 
       exerciseStage[exerciseId] < exerciseStage[bestExercise])
    ) {
      bestScore = score;
      bestExercise = exerciseId;
    }
  }
  
  return {
    bestExercise,
    bestScore,
    allScores
  };
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Create default skill weights (all neutral = 1)
 * @returns {Record<Skill, number>}
 */
export function createDefaultSkillWeights() {
  const weights = {};
  for (const skill of SKILLS) {
    weights[skill] = 1;
  }
  return weights;
}

/**
 * Create default student preferences (all neutral = 1)
 * @returns {Record<Skill, number>}
 */
export function createDefaultStudentPrefs() {
  const prefs = {};
  for (const skill of SKILLS) {
    prefs[skill] = 1;
  }
  return prefs;
}

/**
 * Create a proficiency object with all skills at a given level
 * @param {number} level - Proficiency level (0-1)
 * @returns {Record<Skill, number>}
 */
export function createUniformProficiency(level) {
  const proficiency = {};
  for (const skill of SKILLS) {
    proficiency[skill] = level;
  }
  return proficiency;
}

/**
 * Validate proficiency values are in valid range
 * @param {Record<Skill, number>} proficiency
 * @returns {boolean}
 */
export function validateProficiency(proficiency) {
  for (const skill of SKILLS) {
    const value = proficiency[skill];
    if (value !== undefined && (value < 0 || value > 1 || isNaN(value))) {
      return false;
    }
  }
  return true;
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  // Constants
  SKILLS,
  EXERCISE_TYPES,
  GAIN_MATRIX,
  EXERCISE_STAGE,
  
  // Core functions
  computeNeed,
  computeStageWeight,
  scoreExerciseForItem,
  getBestExerciseForItem,
  
  // Utilities
  createDefaultSkillWeights,
  createDefaultStudentPrefs,
  createUniformProficiency,
  validateProficiency
};
