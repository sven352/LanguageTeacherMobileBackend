/**
 * Improved Exercise Selection System
 * 
 * Extends the exercise scoring system with:
 * - Stage-based gating (hard constraints instead of soft penalties)
 * - Variety penalty (avoid repeating same exercise types)
 * - Softmax sampling (probabilistic selection instead of argmax)
 */

import { 
  scoreExerciseForItem, 
  EXERCISE_TYPES 
} from './exerciseScoring.js';

// ============================================================================
// CONSTANTS AND CONFIGURATION
// ============================================================================

/**
 * Stage-based exercise gating.
 * Each stage defines which exercise types are allowed.
 */
export const STAGE_ALLOWED_EXERCISES = {
  1: [
    'read_translate',
    'listen_translate',
    'repeat_after_me'
  ],
  2: [
    'read_translate',
    'listen_translate',
    'repeat_after_me',
    'translate_speak',
    'read_out_loud'
  ],
  3: [
    'read_translate',
    'listen_translate',
    'repeat_after_me',
    'translate_speak',
    'read_out_loud',
    'translate_write',
    'transcribe'
  ]
};

/**
 * Default variety penalty coefficient.
 * Higher values = stronger penalty against repetition.
 */
export const DEFAULT_VARIETY_ALPHA = 0.4;

/**
 * Default softmax temperature.
 * Lower = greedier (closer to argmax)
 * Higher = more exploratory (closer to uniform)
 */
export const DEFAULT_TEMPERATURE = 0.7;

/**
 * Size of recent exercise window for variety tracking
 */
export const VARIETY_WINDOW_SIZE = 10;

// ============================================================================
// STAGE-BASED GATING
// ============================================================================

/**
 * Get allowed exercise types for a given stage.
 * 
 * @param {number} stage - Stage number (1, 2, or 3)
 * @returns {Array<string>} Array of allowed exercise type IDs
 */
export function getAllowedExerciseTypesForStage(stage) {
  const normalizedStage = Math.max(1, Math.min(3, stage)); // Clamp to 1-3
  return STAGE_ALLOWED_EXERCISES[normalizedStage] || STAGE_ALLOWED_EXERCISES[1];
}

// ============================================================================
// VARIETY PENALTY
// ============================================================================

/**
 * Count occurrences of each exercise type in recent history.
 * 
 * @param {Array<string>} recentExercises - Array of recent exercise type IDs
 * @returns {Object} Count per exercise type
 */
export function countRecentExerciseTypes(recentExercises) {
  const counts = {};
  
  for (const exerciseType of EXERCISE_TYPES) {
    counts[exerciseType] = 0;
  }
  
  for (const exerciseType of recentExercises) {
    if (counts[exerciseType] !== undefined) {
      counts[exerciseType] += 1;
    }
  }
  
  return counts;
}

/**
 * Apply variety penalty to exercise scores.
 * 
 * @param {Object} scores - Base scores per exercise type
 * @param {Object} recentCounts - Count of recent uses per type
 * @param {number} [alpha] - Variety penalty coefficient
 * @returns {Object} Adjusted scores per exercise type
 */
export function applyVarietyPenalty(scores, recentCounts, alpha = DEFAULT_VARIETY_ALPHA) {
  const adjustedScores = {};
  
  for (const [exerciseType, baseScore] of Object.entries(scores)) {
    const recentCount = recentCounts[exerciseType] || 0;
    
    // Penalty formula: adjustedScore = baseScore / (1 + alpha * recentCount)
    adjustedScores[exerciseType] = baseScore / (1 + alpha * recentCount);
  }
  
  return adjustedScores;
}

// ============================================================================
// SOFTMAX SAMPLING
// ============================================================================

/**
 * Pick an exercise type using softmax sampling.
 * Converts scores to probabilities and samples accordingly.
 * 
 * @param {Object} scores - Scores per exercise type
 * @param {Array<string>} allowedTypes - Exercise types to consider
 * @param {number} [temperature] - Softmax temperature
 * @returns {string} Selected exercise type ID
 */
export function pickExerciseTypeWithSoftmax(
  scores,
  allowedTypes,
  temperature = DEFAULT_TEMPERATURE
) {
  // Filter to valid types with finite scores
  const validTypes = allowedTypes.filter(t => 
    scores[t] !== undefined && 
    Number.isFinite(scores[t])
  );
  
  if (validTypes.length === 0) {
    throw new Error('No valid exercise types to choose from');
  }
  
  if (validTypes.length === 1) {
    return validTypes[0];
  }
  
  // Subtract max for numerical stability
  const maxScore = Math.max(...validTypes.map(t => scores[t]));
  const exps = validTypes.map(t => 
    Math.exp((scores[t] - maxScore) / temperature)
  );
  
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map(e => e / sumExp);
  
  // Sample according to probabilities
  const r = Math.random();
  let acc = 0;
  
  for (let i = 0; i < validTypes.length; i++) {
    acc += probs[i];
    if (r <= acc) {
      return validTypes[i];
    }
  }
  
  // Fallback (should rarely happen due to numerical precision)
  return validTypes[validTypes.length - 1];
}

// ============================================================================
// INTEGRATED SELECTION
// ============================================================================

/**
 * Select the best exercise type for a vocabulary item using the complete system:
 * - Base scoring from exerciseScoring
 * - Stage-based gating
 * - Variety penalty
 * - Softmax sampling
 * 
 * @param {Object} params
 * @param {Object} params.proficiency - Skill proficiency profile
 * @param {number} params.currentStage - Current learning stage (1-3)
 * @param {Object} [params.skillWeights] - Global skill weights
 * @param {Object} [params.studentSkillPrefs] - Student preferences
 * @param {Array<string>} [params.recentExercises] - Recent exercise history
 * @param {number} [params.varietyAlpha] - Variety penalty coefficient
 * @param {number} [params.temperature] - Softmax temperature
 * @returns {Object} { selectedExercise, baseScores, adjustedScores, probabilities }
 */
export function selectExerciseForItem({
  proficiency,
  currentStage,
  skillWeights = {},
  studentSkillPrefs = {},
  recentExercises = [],
  varietyAlpha = DEFAULT_VARIETY_ALPHA,
  temperature = DEFAULT_TEMPERATURE
}) {
  // 1. Get allowed exercises for stage (hard gating)
  const allowedTypes = getAllowedExerciseTypesForStage(currentStage);
  
  // 2. Compute base scores for all allowed types
  const baseScores = {};
  
  for (const exerciseType of allowedTypes) {
    try {
      baseScores[exerciseType] = scoreExerciseForItem({
        exerciseId: exerciseType,
        proficiency,
        skillWeights,
        studentSkillPrefs,
        currentStage,
      });
    } catch (error) {
      console.warn(`[exerciseSelection] Error scoring ${exerciseType}:`, error.message);
      baseScores[exerciseType] = 0;
    }
  }
  
  // 3. Apply variety penalty
  const recentCounts = countRecentExerciseTypes(
    recentExercises.slice(-VARIETY_WINDOW_SIZE)
  );
  
  const adjustedScores = applyVarietyPenalty(baseScores, recentCounts, varietyAlpha);
  
  // 4. Use softmax sampling to pick exercise
  const selectedExercise = pickExerciseTypeWithSoftmax(
    adjustedScores,
    allowedTypes,
    temperature
  );
  
  // 5. Calculate probabilities for debugging/logging
  const maxScore = Math.max(...allowedTypes.map(t => adjustedScores[t]));
  const exps = allowedTypes.map(t => 
    Math.exp((adjustedScores[t] - maxScore) / temperature)
  );
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probabilities = {};
  allowedTypes.forEach((t, i) => {
    probabilities[t] = exps[i] / sumExp;
  });
  
  return {
    selectedExercise,
    baseScores,
    adjustedScores,
    probabilities,
    allowedTypes,
    recentCounts
  };
}

/**
 * Legacy wrapper that maintains backward compatibility with getBestExerciseForItem.
 * Returns the exercise with highest score instead of sampling (for testing).
 * 
 * @param {Object} params - Same as selectExerciseForItem
 * @returns {Object} { bestExercise, bestScore, allScores }
 */
export function getBestExerciseForItemWithGating(params) {
  const result = selectExerciseForItem({
    ...params,
    temperature: 0.01 // Very low temperature = nearly deterministic
  });
  
  return {
    bestExercise: result.selectedExercise,
    bestScore: result.adjustedScores[result.selectedExercise],
    allScores: result.adjustedScores
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  // Constants
  STAGE_ALLOWED_EXERCISES,
  DEFAULT_VARIETY_ALPHA,
  DEFAULT_TEMPERATURE,
  VARIETY_WINDOW_SIZE,
  
  // Stage gating
  getAllowedExerciseTypesForStage,
  
  // Variety penalty
  countRecentExerciseTypes,
  applyVarietyPenalty,
  
  // Softmax sampling
  pickExerciseTypeWithSoftmax,
  
  // Integrated selection
  selectExerciseForItem,
  getBestExerciseForItemWithGating
};
