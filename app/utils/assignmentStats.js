/**
 * Assignment Statistics Calculator
 * 
 * This module provides functions to calculate various statistics for student assignments,
 * including per-item skill proficiencies and aggregated assignment-level metrics.
 */

import { SKILLS, GAIN_MATRIX } from './exerciseScoring.js';

/**
 * Calculate proficiency for a specific skill based on exercise performance history
 * 
 * @param {Object} vocabProgress - Vocabulary progress object from StudentAssignmentProgress
 * @param {string} skill - Skill to calculate proficiency for
 * @returns {number} Proficiency value between 0 and 1
 */
function calculateSkillProficiency(vocabProgress, skill) {
  if (!vocabProgress || vocabProgress.attemptsCount === 0) {
    return 0; // No data = beginner
  }
  
  // Map exercise types to skills they train (from GAIN_MATRIX)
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
 * Build complete skill proficiency profile for a vocabulary item
 * 
 * @param {Object} vocabProgress - Vocabulary progress object
 * @returns {Object} Object with proficiency for each skill (0-1) and percentage (0-100)
 */
export function buildSkillStats(vocabProgress) {
  const stats = {};
  
  for (const skill of SKILLS) {
    const proficiency = calculateSkillProficiency(vocabProgress, skill);
    stats[skill] = {
      proficiency: proficiency,
      percentage: Math.round(proficiency * 100),
      level: getProficiencyLevel(proficiency)
    };
  }
  
  return stats;
}

/**
 * Get human-readable proficiency level
 * 
 * @param {number} proficiency - Proficiency value (0-1)
 * @returns {string} Level name
 */
function getProficiencyLevel(proficiency) {
  if (proficiency >= 0.8) return 'mastered';
  if (proficiency >= 0.6) return 'proficient';
  if (proficiency >= 0.4) return 'developing';
  if (proficiency >= 0.2) return 'beginner';
  return 'not_started';
}

/**
 * Calculate aggregated statistics for an entire assignment
 * 
 * @param {Object} progressDoc - StudentAssignmentProgress document
 * @returns {Object} Aggregated statistics
 */
export function calculateAssignmentStats(progressDoc) {
  if (!progressDoc || !progressDoc.vocabularyProgress) {
    return {
      totalItems: 0,
      itemsStarted: 0,
      itemsMastered: 0,
      totalAttempts: 0,
      correctAttempts: 0,
      accuracy: 0,
      averageSkills: {},
      skillDistribution: {},
      lastPracticeAt: null,
      totalExercisesCompleted: 0
    };
  }

  let totalAttempts = 0;
  let correctAttempts = 0;
  const skillTotals = {};
  const skillCounts = {};
  
  // Initialize skill accumulators
  for (const skill of SKILLS) {
    skillTotals[skill] = 0;
    skillCounts[skill] = 0;
  }

  // Aggregate across all vocabulary items
  for (const vocabProgress of progressDoc.vocabularyProgress) {
    totalAttempts += vocabProgress.attemptsCount || 0;
    correctAttempts += vocabProgress.correctCount || 0;
    
    // Calculate skills for this item
    const itemSkills = buildSkillStats(vocabProgress);
    
    for (const skill of SKILLS) {
      if (itemSkills[skill].proficiency > 0) {
        skillTotals[skill] += itemSkills[skill].proficiency;
        skillCounts[skill]++;
      }
    }
  }

  // Calculate averages
  const averageSkills = {};
  const skillDistribution = {};
  
  for (const skill of SKILLS) {
    const avgProficiency = skillCounts[skill] > 0 
      ? skillTotals[skill] / skillCounts[skill] 
      : 0;
    
    averageSkills[skill] = {
      proficiency: avgProficiency,
      percentage: Math.round(avgProficiency * 100),
      level: getProficiencyLevel(avgProficiency),
      itemsTracked: skillCounts[skill]
    };

    // Distribution by level
    skillDistribution[skill] = {
      mastered: 0,
      proficient: 0,
      developing: 0,
      beginner: 0,
      not_started: 0
    };
  }

  // Count items by proficiency level for each skill
  for (const vocabProgress of progressDoc.vocabularyProgress) {
    const itemSkills = buildSkillStats(vocabProgress);
    
    for (const skill of SKILLS) {
      const level = itemSkills[skill].level;
      skillDistribution[skill][level]++;
    }
  }

  const accuracy = totalAttempts > 0 
    ? Math.round((correctAttempts / totalAttempts) * 100) 
    : 0;

  return {
    totalItems: progressDoc.vocabularyProgress.length,
    itemsStarted: progressDoc.overallProgress?.inProgressItems || 0,
    itemsMastered: progressDoc.overallProgress?.masteredItems || 0,
    totalAttempts,
    correctAttempts,
    accuracy,
    averageSkills,
    skillDistribution,
    lastPracticeAt: progressDoc.lastPracticeAt,
    totalExercisesCompleted: progressDoc.totalExercisesCompleted || 0,
    completionPercentage: progressDoc.vocabularyProgress.length > 0
      ? Math.round(((progressDoc.overallProgress?.masteredItems || 0) / progressDoc.vocabularyProgress.length) * 100)
      : 0
  };
}

/**
 * Get detailed stats for a single vocabulary item
 * 
 * @param {Object} vocabProgress - Vocabulary progress object
 * @returns {Object} Detailed item statistics
 */
export function getVocabularyItemStats(vocabProgress) {
  if (!vocabProgress) {
    return {
      status: 'not_started',
      attemptsCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      accuracy: 0,
      skills: buildSkillStats(null),
      exerciseTypePerformance: {},
      lastAttemptAt: null,
      masteredAt: null
    };
  }

  const accuracy = vocabProgress.attemptsCount > 0
    ? Math.round((vocabProgress.correctCount / vocabProgress.attemptsCount) * 100)
    : 0;

  // Convert exercise type performance Map to object
  const exerciseTypePerformance = {};
  if (vocabProgress.exerciseTypePerformance) {
    for (const [exerciseType, performance] of vocabProgress.exerciseTypePerformance.entries()) {
      const typeAccuracy = performance.attempts > 0
        ? Math.round((performance.correct / performance.attempts) * 100)
        : 0;
      
      exerciseTypePerformance[exerciseType] = {
        attempts: performance.attempts,
        correct: performance.correct,
        accuracy: typeAccuracy,
        lastAttempt: performance.lastAttempt
      };
    }
  }

  return {
    status: vocabProgress.status,
    attemptsCount: vocabProgress.attemptsCount,
    correctCount: vocabProgress.correctCount,
    incorrectCount: vocabProgress.incorrectCount,
    accuracy,
    skills: buildSkillStats(vocabProgress),
    exerciseTypePerformance,
    lastAttemptAt: vocabProgress.lastAttemptAt,
    masteredAt: vocabProgress.masteredAt
  };
}

/**
 * Get stats for all vocabulary items in an assignment with their details
 * 
 * @param {Object} progressDoc - StudentAssignmentProgress document
 * @param {Array} vocabularyItems - Array of vocabulary item objects with full details
 * @returns {Array} Array of vocabulary items with their stats
 */
export function getVocabularyItemsWithStats(progressDoc, vocabularyItems) {
  if (!vocabularyItems || vocabularyItems.length === 0) {
    return [];
  }

  return vocabularyItems.map(item => {
    const vocabProgress = progressDoc?.vocabularyProgress?.find(
      vp => vp.vocabularyItemId.toString() === item._id.toString()
    );

    return {
      ...item.toObject ? item.toObject() : item,
      stats: getVocabularyItemStats(vocabProgress)
    };
  });
}
