import mongoose from "mongoose";

const vocabularyTopicSchema = new mongoose.Schema(
    {
        study_language: {
            type: String,
            required: true,
        },
        cefr_level: {
            type: String,
            enum: ["A0", "A1", "A2", "B1", "B2", "C1", "C2"],
            required: true,
        },
        cefr_sublevel: {
            type: String,
            enum: ["A0", "A1.1", "A1.2", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1", "B2.2", "C1.1", "C1.2", "C2.1", "C2.2"],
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