import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import { type } from "microsoft-cognitiveservices-speech-sdk/distrib/lib/src/common.speech/SpeechServiceConfig";


const grammarTopicSchema = new mongoose.Schema(
    {
        grammarTopic: {
            type: ObjectId, // reference to grammar_topics collection
            required: true,
        },
        importance: {
            type: String,
            enum: ["mandatory", "optional"],
            default: "mandatory",
        }
    }
)

const vocabularySchema = new mongoose.Schema(
    {
        vocabulary: {
            type: ObjectId, // reference to corpus collection
            required: true,
        },
        importance: {
            type: String,
            enum: ["mandatory", "optional"],
            default: "mandatory",
        }
    }
)

const courseSchema = new mongoose.Schema(
    {
        title: {
        type: String,
        required: true,
        },
        description: {
        type: String,
        required: true,
        },
        studyLanguage: {
        type: String,
        required: true,
        },
        level: {
        type: String,
        required: true,
        enum: ["A0", "A1", "A2", "B1", "B2", "C1", "C2"],
        },
        createdBy: {
        type: ObjectId,
        required: true,
        },
        // uploaded raw content
        fileUrls: {
        type: [String],
        default: [],
        },
        texts: {
        type: [String],
        default: [],
        },
        imageUrls: {
        type: [String],
        default: [],
        },
        // generated content
        grammarTopics: {
        type: [grammarTopicSchema],
        default: [],
        },
        vocabulary: {
        type: [vocabularySchema],
        default: [],
        },
        courseDuration: { // in days
        type: Number,
        required: false,
        },
    },
    { timestamps: true }
);

const Course = mongoose.model("Course", courseSchema);

export default Course;