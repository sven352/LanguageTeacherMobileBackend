import mongoose from "mongoose";

import { grammarTopicSchema, vocabularyTopicSchema } from "./Module.js";

const contentSchema = new mongoose.Schema({
    content_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Content",
        required: true,
    },
    text: {
        type: String,
        required: true,
    },
    audio_url: {
        type: String,
        required: false,
    },
    image_url: {
        type: String,
        required: false,
    },
});

const contextSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ["sentence", "phrase", "word","idiom", "conjugation"],
        required: true,
    },
    pos: {
        type: String,
        enum: ["noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection"],
        required: false,
    },
    phrase_type: {
        type: String,
        enum: ["noun phrase", "verb phrase", "prepositional phrase", "adjective phrase"],
        required: false,
    },
    sentence_type: {
        type: String,
        enum: ["statement", "question", "exclamation"],
        required: false,
    },
    tense: {
        type: String,
        enum: ["présent", "imparfait", "passé composé", "plus-que-parfait", "passé simple", "passé antérieur", "futur simple", "futur antérieur", "conditionnel présent", "conditionnel passé", "subjonctif présent", "subjonctif passé", "subjonctif imparfait", "subjonctif plus-que-parfait", "impératif présent", "impératif passé", "infinitif présent", "infinitif passé", "participe présent", "participe passé", "gérondif"],
        required: false,
    },
});

// const translationSchema = new mongoose.Schema({
//     ui_language: {
//         type: [contentSchema],
//         required: true,
//     },
// });


const corpusSchema = new mongoose.Schema({
    study_language: {
        type: String,
        required: true,
    },
    content: {
        type: contentSchema,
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
    context:
    {
        type: contextSchema,
        required: false,
    },
    translations: {
        type: Map,
        of: contentSchema,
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
});

const Corpus = mongoose.model("Corpus", corpusSchema);

export default Corpus;

