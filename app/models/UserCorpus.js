import mongoose from "mongoose";
import { grammarTopicSchema, vocabularyTopicSchema } from "./Module.js";

const statisticsSchema = new mongoose.Schema({
    attempts_easy: {
        type: Number,
        required: false,
    },
    attempts_medium: {
        type: Number,
        required: false,
    },
    attempts_hard: {
        type: Number,
        required: false,
    },
    score_easy: {
        type: Number,
        required: false,
    },
    score_medium: {
        type: Number,
        required: false,
    },
    score_hard: {
        type: Number,
        required: false,
    },
    overall_score: {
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
});

const userCorpusSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    corpus_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Corpus",
        required: true,
    },
    study_language: {
        type: String,
        required: true,
    },
    grammar_topics: {
        type: [grammarTopicSchema],
        required: false,
    },
    vocabulary_topics: {
        type: [vocabularyTopicSchema],
        required: false,
    },
    statistics: {
        type: statisticsSchema,
        required: false,
    },
    report: {
        type: String,
        required: false,
    },
    status: {
        type: String,
        required: true,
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
});

const UserCorpus = mongoose.model("User_Corpus", userCorpusSchema);

export default UserCorpus;