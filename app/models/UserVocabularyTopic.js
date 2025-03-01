import mongoose from "mongoose";

const userVocabularyTopicSchema = new mongoose.Schema(
    {
        user_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        study_language: {
            type: String,
            required: true,
        },
        vocabulary_topic_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "VocabularyTopic",
            required: true,
        },
        num_not_started: {
            type: Number,
            required: false,
        },
        num_in_progress: {
            type: Number,
            required: false,
        },
        num_completed: {
            type: Number,
            required: false,
        },
        report: {
            type: String,
            required: false,
        },
        status: {
            type: String,
            required: false,
        },
        last_attempt: {
            type: Date,
            required: false,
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

const UserVocabularyTopic = mongoose.model("User_Vocabulary_Topic", userVocabularyTopicSchema);

export default UserVocabularyTopic;