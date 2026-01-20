import VocabularySource from "../models/vocabularySource/VocabularySource.js";
import synthesizeAndStoreAudio from "./audioService.js";

/**
 * Service for managing vocabulary source collection
 * Handles deduplication and CRUD operations for vocabulary items
 */

/**
 * Process vocabulary items and create/find vocabulary source records
 * @param {Array} vocabularyItems - Array of vocabulary items to process
 * @param {string} studyLanguage - Study language code
 * @param {string} knownLanguage - Known language code  
 * @param {string} userId - User ID who created the vocabulary
 * @param {boolean} generateAudio - Whether to generate audio files
 * @returns {Array} Array of vocabulary source ObjectIds with metadata
 */
export const processVocabularyItems = async (vocabularyItems, studyLanguage, knownLanguage, userId, generateAudio = true) => {
  console.log(`[VocabularySourceService] Processing ${vocabularyItems.length} vocabulary items...`);
  
  const processedItems = [];
  let createdCount = 0;
  let existingCount = 0;

  for (const item of vocabularyItems) {
    try {
      // Prepare vocabulary data
      const vocabularyData = {
        studyLanguageText: item.studyLanguageText.trim(),
        translationText: item.translationText.trim(),
        itemType: item.itemType || "word",
        notes: item.notes || "",
        studyLanguage,
        knownLanguage,
        firstCreatedBy: userId,
      };

      // Generate audio if required and not already provided
      if (generateAudio) {
        if (!item.studyLanguageAudio && item.studyLanguageText) {
          try {
            vocabularyData.studyLanguageAudio = await synthesizeAndStoreAudio(
              studyLanguage,
              item.studyLanguageText
            );
            console.log(`[VocabularySourceService] Generated study language audio for: ${item.studyLanguageText}`);
          } catch (error) {
            console.error("Failed to generate study language audio:", error);
          }
        } else {
          vocabularyData.studyLanguageAudio = item.studyLanguageAudio;
        }

        if (!item.translationAudio && item.translationText) {
          try {
            vocabularyData.translationAudio = await synthesizeAndStoreAudio(
              knownLanguage,
              item.translationText
            );
            console.log(`[VocabularySourceService] Generated translation audio for: ${item.translationText}`);
          } catch (error) {
            console.error("Failed to generate translation audio:", error);
          }
        } else {
          vocabularyData.translationAudio = item.translationAudio;
        }
      }

      // Find or create vocabulary source record
      const { vocabularyItem, created } = await VocabularySource.findOrCreate(vocabularyData);

      if (created) {
        createdCount++;
        console.log(`[VocabularySourceService] Created new vocabulary: "${vocabularyItem.studyLanguageText}" -> "${vocabularyItem.translationText}"`);
      } else {
        existingCount++;
        console.log(`[VocabularySourceService] Found existing vocabulary: "${vocabularyItem.studyLanguageText}" -> "${vocabularyItem.translationText}"`);
      }

      // Store reference with category information
      processedItems.push({
        vocabularySourceId: vocabularyItem._id,
        category: item.category || "mandatory",
        // Keep the original local metadata for processing
        originalItemType: item.itemType,
        originalWordClass: item.wordClass,
        originalNotes: item.notes,
      });

    } catch (error) {
      console.error(`[VocabularySourceService] Error processing vocabulary item "${item.studyLanguageText}":`, error);
      // Continue processing other items
    }
  }

  console.log(`[VocabularySourceService] Processing complete: ${createdCount} new, ${existingCount} existing items`);
  return processedItems;
};

/**
 * Get vocabulary items by IDs with full details
 * @param {Array} vocabularySourceIds - Array of vocabulary source ObjectIds
 * @returns {Array} Array of vocabulary items with full details
 */
export const getVocabularyByIds = async (vocabularySourceIds) => {
  try {
    const vocabularyItems = await VocabularySource.find({
      _id: { $in: vocabularySourceIds }
    }).lean();

    return vocabularyItems;
  } catch (error) {
    console.error("[VocabularySourceService] Error fetching vocabulary by IDs:", error);
    throw error;
  }
};

/**
 * Search for vocabulary items by text content
 * @param {string} searchText - Text to search for
 * @param {string} studyLanguage - Study language filter
 * @param {string} knownLanguage - Known language filter
 * @param {number} limit - Maximum results to return
 * @returns {Array} Array of matching vocabulary items
 */
export const searchVocabulary = async (searchText, studyLanguage = null, knownLanguage = null, limit = 20) => {
  try {
    const query = {
      $or: [
        { studyLanguageText: new RegExp(searchText, 'i') },
        { translationText: new RegExp(searchText, 'i') }
      ]
    };

    if (studyLanguage) {
      query.studyLanguage = studyLanguage;
    }
    if (knownLanguage) {
      query.knownLanguage = knownLanguage;
    }

    const vocabularyItems = await VocabularySource.find(query)
      .sort({ usageCount: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    return vocabularyItems;
  } catch (error) {
    console.error("[VocabularySourceService] Error searching vocabulary:", error);
    throw error;
  }
};

/**
 * Get vocabulary usage statistics
 * @param {string} studyLanguage - Study language filter
 * @param {string} knownLanguage - Known language filter
 * @returns {Object} Usage statistics
 */
export const getVocabularyStats = async (studyLanguage = null, knownLanguage = null) => {
  try {
    const query = {};
    if (studyLanguage) query.studyLanguage = studyLanguage;
    if (knownLanguage) query.knownLanguage = knownLanguage;

    const stats = await VocabularySource.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalItems: { $sum: 1 },
          totalUsage: { $sum: "$usageCount" },
          averageUsage: { $avg: "$usageCount" },
          wordsCount: {
            $sum: { $cond: [{ $eq: ["$itemType", "word"] }, 1, 0] }
          },
          sentencesCount: {
            $sum: { $cond: [{ $eq: ["$itemType", "sentence"] }, 1, 0] }
          }
        }
      }
    ]);

    return stats.length > 0 ? stats[0] : {
      totalItems: 0,
      totalUsage: 0,
      averageUsage: 0,
      wordsCount: 0,
      sentencesCount: 0
    };
  } catch (error) {
    console.error("[VocabularySourceService] Error getting vocabulary stats:", error);
    throw error;
  }
};

/**
 * Delete unused vocabulary items (with usage count of 1 or 0)
 * This should be used carefully, preferably in maintenance scripts
 * @param {number} maxUsageCount - Maximum usage count for items to delete
 * @returns {number} Number of items deleted
 */
export const cleanupUnusedVocabulary = async (maxUsageCount = 0) => {
  try {
    const result = await VocabularySource.deleteMany({
      usageCount: { $lte: maxUsageCount }
    });

    console.log(`[VocabularySourceService] Cleaned up ${result.deletedCount} unused vocabulary items`);
    return result.deletedCount;
  } catch (error) {
    console.error("[VocabularySourceService] Error cleaning up vocabulary:", error);
    throw error;
  }
};

export default {
  processVocabularyItems,
  getVocabularyByIds,
  searchVocabulary,
  getVocabularyStats,
  cleanupUnusedVocabulary,
};