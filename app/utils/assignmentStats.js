/**
 * Assignment Statistics Calculator
 * 
 * This module provides functions to calculate various statistics for student assignments,
 * including per-item skill proficiencies and aggregated assignment-level metrics.
 */

import { SKILLS, GAIN_MATRIX } from './exerciseScoring.js';
import Class from '../models/classRoomManagement/Classes.js';
import User from '../models/User.js';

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
  
  // Get the actual GAIN_MATRIX to determine which exercises train which skills
  // An exercise trains a skill if its gain value is > 0
  const exerciseTrainsSkill = {};
  for (const [exerciseType, gains] of Object.entries(GAIN_MATRIX)) {
    exerciseTrainsSkill[exerciseType] = gains[skill] > 0;
  }
  
  let totalAttempts = 0;
  let correctAttempts = 0;
  
  // Aggregate performance from all exercise types that train this skill
  if (vocabProgress.exerciseTypePerformance) {
    for (const [exerciseType, performance] of vocabProgress.exerciseTypePerformance.entries()) {
      // Check if this exercise type trains the current skill
      if (exerciseTrainsSkill[exerciseType]) {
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
  const confidenceFactor = Math.min(totalAttempts / 3, 1); // Max confidence at 10 attempts
  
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
 * Calculate overall status for a vocabulary item based on average proficiency across all skills
 * 
 * @param {Object} vocabProgress - Vocabulary progress object
 * @returns {string} Status level: 'mastered', 'proficient', 'developing', 'beginner', or 'notStarted'
 */
export function getVocabularyItemStatus(vocabProgress) {
  if (!vocabProgress || vocabProgress.attemptsCount === 0) {
    return 'notStarted';
  }
  
  const skillStats = buildSkillStats(vocabProgress);
  const skills = Object.values(skillStats);
  // console.log("vocabProgress:", vocabProgress)
  // console.log("skillStats:", skillStats)
  // console.log("skills:", skills);
  // Calculate average proficiency across all skills
  const avgProficiency = skills.reduce((sum, skill) => sum + skill.proficiency, 0) / skills.length;
  const numberOfAttempts = vocabProgress.attemptsCount;
  
  // Convert to percentage (0-100) for threshold comparison
  const avgPercentage = avgProficiency * 100;
  // console.log('Avg Percentage:', avgPercentage, 'Attempts:', numberOfAttempts);
  if (avgPercentage >= 90) return 'mastered';
  if (avgPercentage >= 70) return 'proficient';
  if (avgPercentage >= 40) return 'developing';
  if (avgPercentage < 40 && numberOfAttempts > 0) return 'beginner';
  return 'notStarted';
}

/**
 * Calculate aggregated statistics for an entire assignment
 * 
 * @param {Object} progressDoc - StudentAssignmentProgress document
 * @param {string} studentId - Student ID for conversation/reading stats lookup
 * @param {string} assignmentId - Assignment ID for conversation/reading stats lookup
 * @returns {Object} Aggregated statistics
 */
export async function calculateAssignmentStats(progressDoc, studentId = null, assignmentId = null) {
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
      totalExercisesCompleted: 0,
      conversationTurns: 0,
      readingsCompleted: 0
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

  // Calculate vocabulary status distribution
  const vocabStatusCounts = {
    mastered: 0,
    proficient: 0,
    developing: 0,
    beginner: 0,
    notStarted: 0
  };
  
  if (progressDoc.vocabularyProgress) {
    for (const vocabProgress of progressDoc.vocabularyProgress) {
      const status = getVocabularyItemStatus(vocabProgress);
      vocabStatusCounts[status] = (vocabStatusCounts[status] || 0) + 1;
    }
  }

  // Calculate conversation and reading stats if IDs provided
  let conversationTurns = 0;
  let readingsCompleted = 0;

  if (studentId && assignmentId) {
    try {
      // Import models dynamically to avoid circular dependencies
      const { default: VocabularyUsageLog } = await import('../models/VocabularyUsageLog.js');
      const { default: ReadingExerciseProgress } = await import('../models/assignments/ReadingExerciseProgress.js');
      
      // Count unique conversation turns from VocabularyUsageLog
      const conversationLogs = await VocabularyUsageLog.find({
        studentId,
        assignmentId,
        sessionType: 'vocabChat'
      }).distinct('turnNumber');
      conversationTurns = conversationLogs.length;
      
      // Count completed reading exercises
      const readingProgress = await ReadingExerciseProgress.findOne({
        studentId,
        assignmentId
      });
      readingsCompleted = readingProgress?.attempts?.filter(a => a.completedAt).length || 0;
    } catch (error) {
      console.error('[calculateAssignmentStats] Error fetching conversation/reading stats:', error);
    }
  }

  return {
    totalItems: progressDoc.vocabularyProgress.length,
    itemsStarted: progressDoc.overallProgress?.inProgressItems || 0,
    itemsMastered: progressDoc.overallProgress?.masteredItems || 0,
    totalAttempts,
    correctAttempts,
    accuracy,
    averageSkills,
    skillDistribution,
    vocabStatusCounts,
    lastPracticeAt: progressDoc.lastPracticeAt,
    totalExercisesCompleted: progressDoc.totalExercisesCompleted || 0,
    completionPercentage: progressDoc.vocabularyProgress.length > 0
      ? Math.round(((progressDoc.overallProgress?.masteredItems || 0) / progressDoc.vocabularyProgress.length) * 100)
      : 0,
    conversationTurns,
    readingsCompleted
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
      status: 'notStarted',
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

  // Calculate status based on average proficiency across all skills
  const calculatedStatus = getVocabularyItemStatus(vocabProgress);

  return {
    status: calculatedStatus,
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

/**
 * Calculate class-wide aggregated statistics across all students for an assignment
 * 
 * @param {Array} progressDocs - Array of StudentAssignmentProgress documents for all students
 * @param {Object} assignment - Assignment object containing classId
 * @returns {Object} Aggregated class statistics
 */
export async function calculateClassAssignmentStats(progressDocs, assignment) {
  // Fetch the class to get all students and their details
  let actualTotalStudents = progressDocs.length;
  let allStudents = [];
  
  if (assignment && assignment.classId) {
    try {
      const classDoc = await Class.findById(assignment.classId);
      if (classDoc && classDoc.studentIds) {
        actualTotalStudents = classDoc.studentIds.length;
        // Fetch all student details from the class
        allStudents = await User.find({ _id: { $in: classDoc.studentIds } }).lean();
      }
    } catch (error) {
      console.error('Error fetching class for student count:', error);
      // Fall back to progressDocs length if error occurs
    }
  }
  
  if (!progressDocs || progressDocs.length === 0) {
    return {
      totalStudents: actualTotalStudents,
      studentsStarted: 0,
      studentsCompleted: 0,
      totalItems: 0,
      itemsStarted: 0,
      itemsMastered: 0,
      totalAttempts: 0,
      correctAttempts: 0,
      accuracy: 0,
      averageSkills: {},
      skillDistribution: {},
      averageCompletionPercentage: 0,
      totalExercisesCompleted: 0,
      studentDistribution: null
    };
  }

  let studentsStarted = 0;
  let studentsCompleted = 0;
  let totalAttempts = 0;
  let correctAttempts = 0;
  let totalCompletionPercentage = 0;
  let totalExercisesCompleted = 0;
  
  const skillTotals = {};
  const skillCounts = {};
  
  // Initialize skill accumulators
  for (const skill of SKILLS) {
    skillTotals[skill] = 0;
    skillCounts[skill] = 0;
  }

  // Student distribution arrays
  const studentCompletionData = [];
  const studentAccuracyData = [];
  const studentSkillData = {};
  for (const skill of SKILLS) {
    studentSkillData[skill] = [];
  }

  // Aggregate across all students
  for (const progressDoc of progressDocs) {
    if (!progressDoc || !progressDoc.vocabularyProgress) continue;

    const studentId = progressDoc.studentId.toString();
    const studentName = progressDoc.studentName || 'Unknown';

    // Count students who have started or completed
    if (progressDoc.startedAt) {
      studentsStarted++;
    }
    if (progressDoc.completedAt) {
      studentsCompleted++;
    }

    // Aggregate attempts
    const studentTotalAttempts = progressDoc.totalExercisesCompleted || 0;
    totalAttempts += studentTotalAttempts;
    totalExercisesCompleted += studentTotalAttempts;

    // Calculate student-level accuracy
    let studentCorrectAttempts = 0;
    for (const vocabProgress of progressDoc.vocabularyProgress) {
      studentCorrectAttempts += vocabProgress.correctCount || 0;
    }
    correctAttempts += studentCorrectAttempts;

    const studentAccuracy = studentTotalAttempts > 0
      ? studentCorrectAttempts / studentTotalAttempts
      : 0;

    // Add student accuracy data point
    studentAccuracyData.push({
      studentId,
      studentName,
      proficiency: studentAccuracy,
      percentage: Math.round(studentAccuracy * 100),
      level: getProficiencyLevel(studentAccuracy)
    });

    // Calculate student skills and aggregate
    const studentSkillTotals = {};
    const studentSkillCounts = {};
    for (const skill of SKILLS) {
      studentSkillTotals[skill] = 0;
      studentSkillCounts[skill] = 0;
    }

    // Aggregate vocabulary progress
    for (const vocabProgress of progressDoc.vocabularyProgress) {
      // Calculate skills for this item
      const itemSkills = buildSkillStats(vocabProgress);
      
      for (const skill of SKILLS) {
        if (itemSkills[skill].proficiency > 0) {
          skillTotals[skill] += itemSkills[skill].proficiency;
          skillCounts[skill]++;
          studentSkillTotals[skill] += itemSkills[skill].proficiency;
          studentSkillCounts[skill]++;
        }
      }
    }

    // Calculate average skill proficiencies for this student
    for (const skill of SKILLS) {
      const avgProficiency = studentSkillCounts[skill] > 0
        ? studentSkillTotals[skill] / studentSkillCounts[skill]
        : 0;
      
      studentSkillData[skill].push({
        studentId,
        studentName,
        proficiency: avgProficiency,
        percentage: Math.round(avgProficiency * 100),
        level: getProficiencyLevel(avgProficiency)
      });
    }

    // Calculate completion percentage for this student
    const studentStats = calculateAssignmentStats(progressDoc);
    const completionPercentage = studentStats.completionPercentage || 0;
    totalCompletionPercentage += completionPercentage;

    // Add student completion data point
    studentCompletionData.push({
      studentId,
      studentName,
      proficiency: completionPercentage / 100,
      percentage: completionPercentage,
      level: getProficiencyLevel(completionPercentage / 100)
    });
  }

  // Calculate class averages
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

    // Distribution by level (count items across all students)
    skillDistribution[skill] = {
      mastered: 0,
      proficient: 0,
      developing: 0,
      beginner: 0,
      not_started: 0
    };
  }

  // Count items by proficiency level for each skill across all students
  for (const progressDoc of progressDocs) {
    if (!progressDoc || !progressDoc.vocabularyProgress) continue;
    
    for (const vocabProgress of progressDoc.vocabularyProgress) {
      const itemSkills = buildSkillStats(vocabProgress);
      
      for (const skill of SKILLS) {
        const level = itemSkills[skill].level;
        skillDistribution[skill][level]++;
      }
    }
  }

  const accuracy = totalAttempts > 0 
    ? Math.round((correctAttempts / totalAttempts) * 100) 
    : 0;

  const averageCompletionPercentage = actualTotalStudents > 0
    ? Math.round(totalCompletionPercentage / actualTotalStudents)
    : 0;

  // Get aggregate item counts from first student (items are same for all)
  const firstProgress = progressDocs.find(p => p && p.vocabularyProgress);
  const totalItems = firstProgress?.vocabularyProgress?.length || 0;

  // Build student list with individual progress data - include ALL students from the class
  const progressMap = new Map();
  progressDocs.forEach(progressDoc => {
    if (progressDoc && progressDoc.studentId) {
      progressMap.set(progressDoc.studentId.toString(), progressDoc);
    }
  });

  // Map all students from the class (not just those with progress)
  const studentList = allStudents.map(student => {
    const studentId = student._id.toString();
    const progressDoc = progressMap.get(studentId);
    
    // Use username or email as fallback for student name
    const studentName = student.username || student.email || 'Unknown';
    
    // Get vocabulary status distribution for this student
    const vocabStatusCounts = {
      mastered: 0,
      proficient: 0,
      developing: 0,
      beginner: 0,
      notStarted: totalItems // Default to all not started
    };
    
    if (progressDoc && progressDoc.vocabularyProgress) {
      // Reset notStarted count and calculate actual status
      vocabStatusCounts.notStarted = 0;
      for (const vocabProgress of progressDoc.vocabularyProgress) {
        const status = getVocabularyItemStatus(vocabProgress);
        vocabStatusCounts[status] = (vocabStatusCounts[status] || 0) + 1;
      }
    }
    
    return {
      studentId,
      studentName,
      vocabStatusCounts,
      totalVocabItems: totalItems,
      speakingWords: progressDoc?.rankMetrics?.speakingWordsProduced || 0,
      readingWords: progressDoc?.rankMetrics?.readingWordsRead || 0,
      overallProgress: progressDoc?.overallProgress || {
        totalItems: totalItems,
        masteredItems: 0,
        inProgressItems: 0,
        notStartedItems: totalItems
      }
    };
  });

  return {
    totalStudents: actualTotalStudents,
    studentsStarted,
    studentsCompleted,
    totalItems,
    totalAttempts,
    correctAttempts,
    accuracy,
    averageSkills,
    skillDistribution,
    averageCompletionPercentage,
    totalExercisesCompleted,
    studentDistribution: {
      completion: studentCompletionData,
      accuracy: studentAccuracyData,
      skills: studentSkillData
    },
    studentList
  };
}

/**
 * Get class-wide stats for all vocabulary items in an assignment
 * Aggregates performance across all students
 * 
 * @param {Array} progressDocs - Array of StudentAssignmentProgress documents for all students
 * @param {Array} vocabularyItems - Array of vocabulary item objects with full details
 * @returns {Array} Array of vocabulary items with aggregated class stats
 */
export async function getVocabularyItemsWithClassStats(progressDocs, vocabularyItems, assignment) {
  if (!vocabularyItems || vocabularyItems.length === 0) {
    return [];
  }

  // Fetch the class to get the actual total number of students
  let actualTotalStudents = progressDocs.length;
  
  if (assignment && assignment.classId) {
    try {
      const classDoc = await Class.findById(assignment.classId);
      if (classDoc && classDoc.studentIds) {
        actualTotalStudents = classDoc.studentIds.length;
      }
    } catch (error) {
      console.error('Error fetching class for student count:', error);
      // Fall back to progressDocs length if error occurs
    }
  }

  return vocabularyItems.map(item => {
    // Aggregate stats for this vocabulary item across all students
    let totalAttempts = 0;
    let correctAttempts = 0;
    let studentsStarted = 0;
    let studentsMastered = 0;
    
    const skillTotals = {};
    const skillCounts = {};
    
    for (const skill of SKILLS) {
      skillTotals[skill] = 0;
      skillCounts[skill] = 0;
    }

    // Student distribution arrays for this item
    const studentAccuracyData = [];
    const studentSkillData = {};
    for (const skill of SKILLS) {
      studentSkillData[skill] = [];
    }
    
    // Status distribution counters
    const statusCounts = {
      mastered: 0,
      proficient: 0,
      developing: 0,
      beginner: 0,
      notStarted: 0
    };

    // Aggregate across all students
    for (const progressDoc of progressDocs) {
      if (!progressDoc || !progressDoc.vocabularyProgress) continue;
      
      const studentId = progressDoc.studentId.toString();
      const studentName = progressDoc.studentName || 'Unknown';

      const vocabProgress = progressDoc.vocabularyProgress.find(
        vp => vp.vocabularyItemId.toString() === item._id.toString()
      );

      if (vocabProgress) {
        const itemAttempts = vocabProgress.attemptsCount || 0;
        const itemCorrect = vocabProgress.correctCount || 0;
        totalAttempts += itemAttempts;
        correctAttempts += itemCorrect;
        
        // Calculate status for this student for this vocabulary item
        const itemStatus = getVocabularyItemStatus(vocabProgress);
        statusCounts[itemStatus]++;
        
        if (vocabProgress.status !== 'not_started') {
          studentsStarted++;
        }
        if (vocabProgress.status === 'mastered') {
          studentsMastered++;
        }

        // Calculate student accuracy for this item
        const studentAccuracy = itemAttempts > 0
          ? itemCorrect / itemAttempts
          : 0;

        studentAccuracyData.push({
          studentId,
          studentName,
          proficiency: studentAccuracy,
          percentage: Math.round(studentAccuracy * 100),
          level: getProficiencyLevel(studentAccuracy)
        });

        // Calculate skills for this student's progress on this item
        const itemSkills = buildSkillStats(vocabProgress);
        
        for (const skill of SKILLS) {
          if (itemSkills[skill].proficiency > 0) {
            skillTotals[skill] += itemSkills[skill].proficiency;
            skillCounts[skill]++;
          }

          // Add student skill data point
          studentSkillData[skill].push({
            studentId,
            studentName,
            proficiency: itemSkills[skill].proficiency,
            percentage: itemSkills[skill].percentage,
            level: itemSkills[skill].level
          });
        }
      } else {
        // Student hasn't started this item yet
        statusCounts.notStarted++;
        
        studentAccuracyData.push({
          studentId,
          studentName,
          proficiency: 0,
          percentage: 0,
          level: 'not_started'
        });

        for (const skill of SKILLS) {
          studentSkillData[skill].push({
            studentId,
            studentName,
            proficiency: 0,
            percentage: 0,
            level: 'not_started'
          });
        }
      }
    }

    // Calculate average skills for this item across all students
    const averageSkills = {};
    for (const skill of SKILLS) {
      const avgProficiency = skillCounts[skill] > 0 
        ? skillTotals[skill] / skillCounts[skill] 
        : 0;
      
      averageSkills[skill] = {
        proficiency: avgProficiency,
        percentage: Math.round(avgProficiency * 100),
        level: getProficiencyLevel(avgProficiency)
      };
    }

    const accuracy = totalAttempts > 0
      ? Math.round((correctAttempts / totalAttempts) * 100)
      : 0;

    return {
      ...item.toObject ? item.toObject() : item,
      stats: {
        status: studentsMastered === actualTotalStudents ? 'mastered' : 
                studentsStarted > 0 ? 'in_progress' : 'not_started',
        attemptsCount: totalAttempts,
        correctCount: correctAttempts,
        accuracy,
        skills: averageSkills,
        studentsStarted,
        studentsMastered,
        totalStudents: actualTotalStudents,
        studentDistribution: {
          accuracy: studentAccuracyData,
          skills: studentSkillData,
          statusCounts: statusCounts
        }
      }
    };
  });
}

/**
 * Calculate the distribution of vocabulary items across status categories
 * for progress visualization
 * 
 * @param {Object} progressDoc - StudentAssignmentProgress document
 * @returns {Object} Distribution counts and percentages for each status
 */
export function getStatusDistribution(progressDoc) {
  if (!progressDoc || !progressDoc.vocabularyProgress || progressDoc.vocabularyProgress.length === 0) {
    return {
      counts: {
        mastered: 0,
        proficient: 0,
        developing: 0,
        beginner: 0,
        notStarted: 0
      },
      percentages: {
        mastered: 0,
        proficient: 0,
        developing: 0,
        beginner: 0,
        notStarted: 0
      },
      total: 0
    };
  }

  const distribution = {
    mastered: 0,
    proficient: 0,
    developing: 0,
    beginner: 0,
    notStarted: 0
  };

  // Count items in each status category
  for (const vocabProgress of progressDoc.vocabularyProgress) {
    const status = getVocabularyItemStatus(vocabProgress);
    distribution[status]++;
  }

  const total = progressDoc.vocabularyProgress.length;
  
  // Calculate percentages
  const percentages = {
    mastered: Math.round((distribution.mastered / total) * 100),
    proficient: Math.round((distribution.proficient / total) * 100),
    developing: Math.round((distribution.developing / total) * 100),
    beginner: Math.round((distribution.beginner / total) * 100),
    notStarted: Math.round((distribution.notStarted / total) * 100)
  };

  return {
    counts: distribution,
    percentages,
    total
  };
}
