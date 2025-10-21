import mongoose from "mongoose";

const vocabularyTopicSchema = new mongoose.Schema(
    {
        study_language: {
            type: String,
            required: true,
        },
        cefr_level: {
            type: String,
            // Remove enum constraint to allow custom CEFR levels
            required: true,
        },
        cefr_sublevel: {
            type: String,
            // Remove enum constraint to allow custom CEFR sublevels
            required: true,
        },
        vocabulary_topic: {
            type: String,
            required: true,
        },
        vocabulary_subtopic: {
            type: String,
            required: true,
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
        updatedAt: {
            type: Date,
            default: Date.now,
        },
    }
);

const VocabularyTopic = mongoose.model("Vocabulary_Topic", vocabularyTopicSchema);

export default VocabularyTopic;