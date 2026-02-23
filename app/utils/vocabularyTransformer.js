/**
 * Utility functions for transforming vocabulary data between frontend and backend formats
 */

/**
 * Transform populated vocabulary references to frontend format
 * @param {Array} vocabularyReferences - Array of vocabulary references with populated vocabularySourceId
 * @returns {Array} Array of vocabulary items in frontend format
 */
export const transformVocabularyForFrontend = (vocabularyReferences) => {
  if (!vocabularyReferences || !Array.isArray(vocabularyReferences)) {
    return [];
  }

  return vocabularyReferences.map(vocabRef => {
    // Handle both populated and unpopulated references
    const vocabularySource = vocabRef.vocabularySourceId;
    
    if (!vocabularySource) {
      console.warn('[VocabularyTransformer] Missing vocabulary source data for reference:', vocabRef._id);
      return {
        _id: vocabRef._id,
        studyLanguageText: 'Missing data',
        translationText: 'Missing data',
        category: vocabRef.category || 'mandatory',
        itemType: 'word',
        notes: '',
        studyLanguageAudio: null,
        translationAudio: null,
      };
    }

    // If vocabularySource is an ObjectId string, it means it wasn't populated
    if (typeof vocabularySource === 'string') {
      console.warn('[VocabularyTransformer] Vocabulary source not populated for reference:', vocabRef._id);
      return {
        _id: vocabRef._id,
        studyLanguageText: 'Not loaded',
        translationText: 'Not loaded', 
        category: vocabRef.category || 'mandatory',
        itemType: 'word',
        notes: '',
        studyLanguageAudio: null,
        translationAudio: null,
      };
    }

    // Transform populated vocabulary source to frontend format
    return {
      _id: vocabRef._id, // Keep the reference ID for editing/deleting
      vocabularySourceId: vocabularySource._id, // Include source ID for reference
      studyLanguageText: vocabularySource.studyLanguageText,
      studyLanguageAudio: vocabularySource.studyLanguageAudio,
      translationText: vocabularySource.translationText,
      translationAudio: vocabularySource.translationAudio,
      category: vocabRef.category || 'mandatory',
      itemType: vocabularySource.itemType || 'word',
      notes: vocabularySource.notes || '',
    };
  });
};

/**
 * Transform lesson/list/assignment data with populated vocabulary for frontend
 * @param {Object} data - Lesson, list, or assignment data with populated vocabulary
 * @returns {Object} Transformed data with vocabulary in frontend format
 */
export const transformDataForFrontend = (data) => {
  if (!data) return null;

  // Handle both lean and mongoose document objects
  const plainData = data.toObject ? data.toObject() : data;

  return {
    ...plainData,
    vocabulary: transformVocabularyForFrontend(plainData.vocabulary)
  };
};

/**
 * Transform multiple items for frontend (for list responses)
 * @param {Array} items - Array of lessons/lists/assignments with populated vocabulary
 * @returns {Array} Array of transformed items
 */
export const transformMultipleForFrontend = (items) => {
  if (!items || !Array.isArray(items)) {
    return [];
  }

  return items.map(item => transformDataForFrontend(item));
};

export default {
  transformVocabularyForFrontend,
  transformDataForFrontend,
  transformMultipleForFrontend,
};