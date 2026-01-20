import mongoose from "mongoose";

/**
 * Centralized vocabulary source collection
 * Stores unique vocabulary items that are referenced by lessons, lists, and assignments
 * Deduplication is based on matching studyLanguageText + translationLanguageText
 */
const vocabularySourceSchema = new mongoose.Schema({
  studyLanguageText: {
    type: String,
    required: true,
    trim: true,
  },
  studyLanguageAudio: {
    type: String,
    required: false,
  },
  translationText: {
    type: String,
    required: true,
    trim: true,
  },
  translationAudio: {
    type: String,
    required: false,
  },
  itemType: {
    type: String,
    enum: ["word", "sentence"],
    required: true,
    default: "word",
  },
  notes: {
    type: String,
    required: false,
  },
  // Track usage statistics
  usageCount: {
    type: Number,
    default: 1,
  },
  // First created metadata
  firstCreatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  // Languages this vocabulary appears in
  studyLanguage: {
    type: String,
    required: true,
    trim: true,
  },
  knownLanguage: {
    type: String,
    required: true,
    trim: true,
  },
}, {
  timestamps: true,
});

// Compound unique index to prevent duplicates
// This ensures same studyLanguageText + translationLanguageText combination is unique
vocabularySourceSchema.index(
  { studyLanguageText: 1, translationLanguageText: 1 }, 
  { unique: true }
);

// Additional indexes for efficient queries
vocabularySourceSchema.index({ studyLanguage: 1, knownLanguage: 1 });
vocabularySourceSchema.index({ itemType: 1 });
vocabularySourceSchema.index({ usageCount: -1 });
vocabularySourceSchema.index({ createdAt: -1 });

// Instance methods
vocabularySourceSchema.methods.incrementUsage = function() {
  this.usageCount += 1;
  return this.save();
};

// Static methods
vocabularySourceSchema.statics.findOrCreate = async function(vocabularyData) {
  const { studyLanguageText, translationText, ...otherData } = vocabularyData;
  
  try {
    // Try to find existing vocabulary item
    let vocabularyItem = await this.findOne({
      studyLanguageText: studyLanguageText.trim(),
      translationText: translationText.trim(),
    });

    if (vocabularyItem) {
      // Increment usage count
      await vocabularyItem.incrementUsage();
      return { vocabularyItem, created: false };
    } else {
      // Create new vocabulary item
      vocabularyItem = new this({
        studyLanguageText: studyLanguageText.trim(),
        translationText: translationText.trim(),
        ...otherData,
      });
      await vocabularyItem.save();
      return { vocabularyItem, created: true };
    }
  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key error, item was created by another process
      // Try to find it again
      const vocabularyItem = await this.findOne({
        studyLanguageText: studyLanguageText.trim(),
        translationText: translationText.trim(),
      });
      if (vocabularyItem) {
        await vocabularyItem.incrementUsage();
        return { vocabularyItem, created: false };
      }
    }
    throw error;
  }
};

const VocabularySource = mongoose.model("VocabularySource", vocabularySourceSchema);

export default VocabularySource;