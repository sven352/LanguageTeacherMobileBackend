import mongoose from "mongoose";


export const grammarTopicSchema = new mongoose.Schema(
    {
    topic_name: {
        type: String,
        required: true,
    },
    grammar_topic_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "GrammarTopic",
        required: false,
    }
    }
);

export const vocabularyTopicSchema = new mongoose.Schema(
    {
    topic_name: {
        type: String,
        required: true,
    },
    vocabulary_topic_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "VocabularyTopic",
        required: false,
    }
    }
);

const lessonPlanSchema = new mongoose.Schema(
    {
        lesson_name: {
            type: String,
            required: true,
        },
        lesson_description: {
            type: String,
            required: true,
        },
        lesson_order: {
            type: Number,
            required: true,
        },
    }
);

const moduleSchema = new mongoose.Schema(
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
    module_name: {
        type: String,
        required: true,
    },
    module_description: {
        type: String,
        required: true,
    },
    module_grammar_section: {
        type: String,
        required: false,
    },
    grammar_topics: {
        type: [grammarTopicSchema],
        required: false,
    },
    vocabulary_topics: {
        type: [vocabularyTopicSchema],
        required: false,
    },
    lesson_plan: {
        type: [lessonPlanSchema],
        required: true,
    },
    vocabulary: {
        type: [mongoose.Schema.Types.ObjectId], // user_corpus_id list
        ref: "UserCorpus", // this makes it a reference to the UserCorpus model
        required: false,
    },
    status: {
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
    
const Module = mongoose.model("Module", moduleSchema);

export default Module;