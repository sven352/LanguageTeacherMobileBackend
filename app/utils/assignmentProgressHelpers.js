/**
 * Assignment Progress API Helpers
 * 
 * Provides helper functions for querying and classifying
 * vocabulary items for UI display based on SRS state.
 */

import { classifyItemsForUI } from './spacedRepetition.js';
import StudentAssignmentProgress from '../models/assignments/StudentAssignmentProgress.js';

/**
 * Get classified vocabulary items for a student's assignment.
 * Returns items organized into UI buckets: due, notSure, recentlyLearned, notStarted.
 * 
 * @param {string} studentId - Student's user ID
 * @param {string} assignmentId - Assignment ID
 * @param {Object} assignment - Assignment document (with vocabulary items)
 * @returns {Promise<Object>} Classified vocabulary items
 */
export async function getClassifiedVocabularyForUI(userId, targetId, vocabularyContainer, progress = null) {
  // Get user progress if not provided
  if (!progress) {
    // Try to determine if this is an assignment or list based on vocabularyContainer structure
    const isAssignment = vocabularyContainer.classId !== undefined;
    if (isAssignment) {
      const { StudentAssignmentProgress } = await import('../models/StudentAssignmentProgress.js');
      progress = await StudentAssignmentProgress.findOne({
        studentId: userId,
        assignmentId: targetId
      });
    } else {
      const { UserListProgress } = await import('../models/lists/index.js');
      progress = await UserListProgress.findOne({
        userId,
        listId: targetId
      });
    }
  }
  
  if (!progress) {
    // No progress yet - all items are "not started"
    console.log(`[getClassifiedVocabularyForUI] No progress found for user ${userId} on ${targetId}`);
    return {
      due: [],
      notSure: [],
      recentlyLearned: [],
      notStarted: vocabularyContainer.vocabulary.map(item => ({
        vocabularyItemId: item._id,
        vocabularyItem: item,
        status: 'not_started'
      })),
      summary: {
        total: vocabularyContainer.vocabulary.length,
        due: 0,
        notSure: 0,
        recentlyLearned: 0,
        notStarted: vocabularyContainer.vocabulary.length
      }
    };
  }
  
  // Map vocabulary items to include progress/SRS state
  const itemsWithProgress = vocabularyContainer.vocabulary.map(vocabItem => {
    const itemProgress = progress.vocabularyProgress.find(
      vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
    );
    
    return {
      vocabularyItemId: vocabItem._id,
      vocabularyItem: vocabItem,
      srs: itemProgress?.srs,
      status: itemProgress?.status || 'not_started',
      attemptsCount: itemProgress?.attemptsCount || 0,
      correctCount: itemProgress?.correctCount || 0,
      ...itemProgress
    };
  });
  
  // Classify using SRS helper
  const classified = classifyItemsForUI(itemsWithProgress, new Date());
  
  // Format for API response (include vocabulary item details)
  const formatItems = (items) => items.map(item => ({
    vocabularyItemId: item.vocabularyItemId,
    vocabularyItem: item.vocabularyItem,
    status: item.status,
    srsState: item.srs,
    performance: {
      attemptsCount: item.attemptsCount || 0,
      correctCount: item.correctCount || 0,
      accuracy: item.attemptsCount ? 
        (item.correctCount / item.attemptsCount).toFixed(2) : 
        0
    }
  }));
  
  return {
    due: formatItems(classified.due),
    notSure: formatItems(classified.notSure),
    recentlyLearned: formatItems(classified.recentlyLearned),
    notStarted: formatItems(classified.notStarted),
    summary: {
      total: assignment.vocabulary.length,
      due: classified.due.length,
      notSure: classified.notSure.length,
      recentlyLearned: classified.recentlyLearned.length,
      notStarted: classified.notStarted.length
    }
  };
}

/**
 * Get items that are due for review for a student's assignment.
 * 
 * @param {string} studentId - Student's user ID
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Array>} Items due for review
 */
export async function getDueItemsForStudent(studentId, assignmentId) {
  const studentProgress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  }).populate({
    path: 'vocabularyProgress.vocabularyItemId',
    model: 'Vocabulary' // Adjust model name if different
  });
  
  if (!studentProgress) {
    return [];
  }
  
  const now = new Date();
  const dueItems = studentProgress.vocabularyProgress.filter(vp => {
    return vp.srs?.nextReviewAt && vp.srs.nextReviewAt <= now;
  });
  
  return dueItems.map(vp => ({
    vocabularyItemId: vp.vocabularyItemId,
    srsState: vp.srs,
    nextReviewAt: vp.srs?.nextReviewAt
  }));
}

/**
 * Get summary statistics for a student's assignment progress.
 * 
 * @param {string} studentId - Student's user ID
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Object>} Summary statistics
 */
export async function getAssignmentSummary(studentId, assignmentId) {
  const studentProgress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  if (!studentProgress) {
    return {
      totalItems: 0,
      notStarted: 0,
      learning: 0,
      mastered: 0,
      dueForReview: 0,
      unstable: 0,
      averageEaseFactor: 0,
      totalPracticeTime: 0
    };
  }
  
  const now = new Date();
  let dueCount = 0;
  let unstableCount = 0;
  let easeFactorSum = 0;
  let easeFactorCount = 0;
  
  for (const vp of studentProgress.vocabularyProgress) {
    if (vp.srs) {
      // Count due items
      if (vp.srs.nextReviewAt && vp.srs.nextReviewAt <= now) {
        dueCount++;
      }
      
      // Count unstable items
      if (vp.srs.consecutiveFails >= 2 || 
          vp.srs.lastResultQuality !== null && vp.srs.lastResultQuality <= 2) {
        unstableCount++;
      }
      
      // Track ease factor
      if (vp.srs.easeFactor) {
        easeFactorSum += vp.srs.easeFactor;
        easeFactorCount++;
      }
    }
  }
  
  return {
    totalItems: studentProgress.overallProgress.totalItems,
    notStarted: studentProgress.overallProgress.notStartedItems,
    learning: studentProgress.overallProgress.inProgressItems,
    mastered: studentProgress.overallProgress.masteredItems,
    dueForReview: dueCount,
    unstable: unstableCount,
    averageEaseFactor: easeFactorCount > 0 ? 
      (easeFactorSum / easeFactorCount).toFixed(2) : 
      2.5,
    totalPracticeTime: Math.round(studentProgress.totalTimeSpentMinutes)
  };
}

/**
 * Get detailed SRS analytics for a student's assignment.
 * 
 * @param {string} studentId - Student's user ID
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Object>} Detailed analytics
 */
export async function getSRSAnalytics(studentId, assignmentId) {
  const studentProgress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  if (!studentProgress || !studentProgress.vocabularyProgress.length) {
    return {
      itemsByInterval: {},
      itemsByRepetitions: {},
      itemsByEaseFactor: {},
      upcomingReviews: []
    };
  }
  
  // Group items by interval ranges
  const intervalBuckets = { '0-1': 0, '1-7': 0, '7-30': 0, '30+': 0 };
  const repetitionBuckets = { '0': 0, '1': 0, '2': 0, '3+': 0 };
  const easeFactorBuckets = { '<1.5': 0, '1.5-2.0': 0, '2.0-2.5': 0, '2.5+': 0 };
  const upcomingReviews = [];
  
  for (const vp of studentProgress.vocabularyProgress) {
    if (!vp.srs) continue;
    
    // Interval distribution
    const interval = vp.srs.intervalDays;
    if (interval <= 1) intervalBuckets['0-1']++;
    else if (interval <= 7) intervalBuckets['1-7']++;
    else if (interval <= 30) intervalBuckets['7-30']++;
    else intervalBuckets['30+']++;
    
    // Repetition distribution
    const reps = vp.srs.repetitions;
    if (reps === 0) repetitionBuckets['0']++;
    else if (reps === 1) repetitionBuckets['1']++;
    else if (reps === 2) repetitionBuckets['2']++;
    else repetitionBuckets['3+']++;
    
    // Ease factor distribution
    const ease = vp.srs.easeFactor;
    if (ease < 1.5) easeFactorBuckets['<1.5']++;
    else if (ease < 2.0) easeFactorBuckets['1.5-2.0']++;
    else if (ease < 2.5) easeFactorBuckets['2.0-2.5']++;
    else easeFactorBuckets['2.5+']++;
    
    // Upcoming reviews (next 7 days)
    if (vp.srs.nextReviewAt) {
      const daysUntil = Math.ceil(
        (vp.srs.nextReviewAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      if (daysUntil >= 0 && daysUntil <= 7) {
        upcomingReviews.push({
          vocabularyItemId: vp.vocabularyItemId,
          nextReviewAt: vp.srs.nextReviewAt,
          daysUntil
        });
      }
    }
  }
  
  // Sort upcoming reviews by date
  upcomingReviews.sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  
  return {
    itemsByInterval: intervalBuckets,
    itemsByRepetitions: repetitionBuckets,
    itemsByEaseFactor: easeFactorBuckets,
    upcomingReviews: upcomingReviews.slice(0, 20) // Top 20 upcoming
  };
}

export default {
  getClassifiedVocabularyForUI,
  getDueItemsForStudent,
  getAssignmentSummary,
  getSRSAnalytics
};
