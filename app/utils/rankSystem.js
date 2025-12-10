/**
 * Rank System for Vocabulary, Reading, and Speaking Practice
 * 
 * This module defines rank thresholds and provides utilities to calculate
 * ranks and progress toward the next rank for different skill competencies.
 */

/**
 * Ordered list of rank names (same for all competencies)
 */
export const RANK_NAMES = [
  "Beginner",
  "Learner",
  "Explorer",
  "Improver",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Emerald",
  "Sapphire",
  "Ruby",
  "Diamond",
  "Elite",
  "Master",
  "Grandmaster"
];

/**
 * Vocabulary rank thresholds based on number of games played
 * Format: [min, max] where max is inclusive (except for Grandmaster which is Infinity)
 */
export const VOCAB_RANK_THRESHOLDS = [
  { rank: "Beginner", min: 0, max: 20 },
  { rank: "Learner", min: 21, max: 40 },
  { rank: "Explorer", min: 41, max: 70 },
  { rank: "Improver", min: 71, max: 110 },
  { rank: "Bronze", min: 111, max: 160 },
  { rank: "Silver", min: 161, max: 220 },
  { rank: "Gold", min: 221, max: 300 },
  { rank: "Platinum", min: 301, max: 400 },
  { rank: "Emerald", min: 401, max: 520 },
  { rank: "Sapphire", min: 521, max: 650 },
  { rank: "Ruby", min: 651, max: 800 },
  { rank: "Diamond", min: 801, max: 1000 },
  { rank: "Elite", min: 1001, max: 1300 },
  { rank: "Master", min: 1301, max: 1700 },
  { rank: "Grandmaster", min: 1701, max: Infinity }
];

/**
 * Reading rank thresholds based on number of words read
 * Format: [min, max] where max is inclusive (except for Grandmaster which is Infinity)
 */
export const READING_RANK_THRESHOLDS = [
  { rank: "Beginner", min: 0, max: 100 },
  { rank: "Learner", min: 101, max: 250 },
  { rank: "Explorer", min: 251, max: 450 },
  { rank: "Improver", min: 451, max: 700 },
  { rank: "Bronze", min: 701, max: 1000 },
  { rank: "Silver", min: 1001, max: 1500 },
  { rank: "Gold", min: 1501, max: 2100 },
  { rank: "Platinum", min: 2101, max: 2800 },
  { rank: "Emerald", min: 2801, max: 3600 },
  { rank: "Sapphire", min: 3601, max: 4500 },
  { rank: "Ruby", min: 4501, max: 5600 },
  { rank: "Diamond", min: 5601, max: 7000 },
  { rank: "Elite", min: 7001, max: 9000 },
  { rank: "Master", min: 9001, max: 12000 },
  { rank: "Grandmaster", min: 12001, max: Infinity }
];

/**
 * Speaking rank thresholds based on number of words produced by the user
 * Format: [min, max] where max is inclusive (except for Grandmaster which is Infinity)
 */
export const SPEAKING_RANK_THRESHOLDS = [
  { rank: "Beginner", min: 0, max: 40 },
  { rank: "Learner", min: 41, max: 120 },
  { rank: "Explorer", min: 121, max: 240 },
  { rank: "Improver", min: 241, max: 400 },
  { rank: "Bronze", min: 401, max: 640 },
  { rank: "Silver", min: 641, max: 960 },
  { rank: "Gold", min: 961, max: 1360 },
  { rank: "Platinum", min: 1361, max: 1840 },
  { rank: "Emerald", min: 1841, max: 2400 },
  { rank: "Sapphire", min: 2401, max: 3040 },
  { rank: "Ruby", min: 3041, max: 3840 },
  { rank: "Diamond", min: 3841, max: 4800 },
  { rank: "Elite", min: 4801, max: 6400 },
  { rank: "Master", min: 6401, max: 8800 },
  { rank: "Grandmaster", min: 8801, max: Infinity }
];

/**
 * Calculate current rank based on metric value and thresholds
 * @param {number} metricValue - The current metric value (games played, words read, words spoken)
 * @param {Array} thresholds - Array of rank threshold objects
 * @returns {Object} { rank: string, rankIndex: number, rankTier: object }
 */
export function calculateRank(metricValue, thresholds) {
  for (let i = 0; i < thresholds.length; i++) {
    const tier = thresholds[i];
    if (metricValue >= tier.min && metricValue <= tier.max) {
      return {
        rank: tier.rank,
        rankIndex: i,
        rankTier: tier
      };
    }
  }
  
  // Fallback to Grandmaster if value exceeds all thresholds
  const grandmasterTier = thresholds[thresholds.length - 1];
  return {
    rank: grandmasterTier.rank,
    rankIndex: thresholds.length - 1,
    rankTier: grandmasterTier
  };
}

/**
 * Calculate progress to next rank
 * @param {number} metricValue - The current metric value
 * @param {Array} thresholds - Array of rank threshold objects
 * @returns {Object} Progress information
 */
export function calculateProgressToNextRank(metricValue, thresholds) {
  const currentRankInfo = calculateRank(metricValue, thresholds);
  const { rankIndex, rankTier } = currentRankInfo;
  
  // If at max rank (Grandmaster), no next rank
  if (rankIndex === thresholds.length - 1) {
    return {
      currentRank: currentRankInfo.rank,
      currentMetricValue: metricValue,
      nextRank: null,
      progressInCurrentRank: metricValue - rankTier.min,
      totalInCurrentRank: null, // Grandmaster has no upper limit
      progressPercentage: 100,
      remainingToNextRank: null
    };
  }
  
  const nextRankTier = thresholds[rankIndex + 1];
  const progressInCurrentRank = metricValue - rankTier.min;
  const totalInCurrentRank = rankTier.max - rankTier.min + 1;
  const progressPercentage = Math.min(100, Math.round((progressInCurrentRank / totalInCurrentRank) * 100));
  const remainingToNextRank = nextRankTier.min - metricValue;
  
  return {
    currentRank: currentRankInfo.rank,
    currentMetricValue: metricValue,
    nextRank: nextRankTier.rank,
    progressInCurrentRank,
    totalInCurrentRank,
    progressPercentage,
    remainingToNextRank: Math.max(0, remainingToNextRank)
  };
}

/**
 * Get vocabulary rank info
 * @param {number} gamesPlayed - Number of vocabulary games played
 * @returns {Object} Rank and progress information
 */
export function getVocabularyRankInfo(gamesPlayed) {
  return {
    metric: "vocabGamesPlayed",
    metricValue: gamesPlayed,
    ...calculateProgressToNextRank(gamesPlayed, VOCAB_RANK_THRESHOLDS)
  };
}

/**
 * Get reading rank info
 * @param {number} wordsRead - Number of words read
 * @returns {Object} Rank and progress information
 */
export function getReadingRankInfo(wordsRead) {
  return {
    metric: "readingWordsRead",
    metricValue: wordsRead,
    ...calculateProgressToNextRank(wordsRead, READING_RANK_THRESHOLDS)
  };
}

/**
 * Get speaking rank info
 * @param {number} wordsProduced - Number of words produced by user
 * @returns {Object} Rank and progress information
 */
export function getSpeakingRankInfo(wordsProduced) {
  return {
    metric: "speakingWordsProduced",
    metricValue: wordsProduced,
    ...calculateProgressToNextRank(wordsProduced, SPEAKING_RANK_THRESHOLDS)
  };
}

/**
 * Get all rank information for a student
 * @param {Object} metrics - Object containing vocabGamesPlayed, readingWordsRead, speakingWordsProduced
 * @returns {Object} All rank information
 */
export function getAllRankInfo(metrics) {
  return {
    vocabulary: getVocabularyRankInfo(metrics.vocabGamesPlayed || 0),
    reading: getReadingRankInfo(metrics.readingWordsRead || 0),
    speaking: getSpeakingRankInfo(metrics.speakingWordsProduced || 0)
  };
}

/**
 * Count words in a text string
 * @param {string} text - Text to count words in
 * @returns {number} Word count
 */
export function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  
  // Trim whitespace and split by whitespace
  // Filter out empty strings
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

/**
 * Cap word count to prevent abuse
 * @param {number} wordCount - Original word count
 * @param {number} maxWords - Maximum allowed words (default 100)
 * @returns {number} Capped word count
 */
export function capWordCount(wordCount, maxWords = 100) {
  return Math.min(wordCount, maxWords);
}
