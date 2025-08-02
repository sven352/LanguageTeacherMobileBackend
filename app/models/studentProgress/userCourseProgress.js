import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import { type } from "microsoft-cognitiveservices-speech-sdk/distrib/lib/src/common.speech/SpeechServiceConfig";

const userCourseProgressSchema = new mongoose.Schema(
    {
        userId: {
            type: ObjectId,
            required: true,
        },
        courseId: {
            type: ObjectId,
            required: true,
        },
        assignmentId: {
            type: ObjectId,
            required: true,
        },
        // course stats
        status: {
            type: String,
            enum: ["not-started", "in-progress", "completed"],
            default: "not-started",
        },
        completionPercentage: {
            type: Number,
            default: 0,
        },
        // additional stats for the main competencies (speaking, listening, reading, writing and conversation)
        wordsSpoken: {
            type: Number,
            default: 0,
        },
        sentencesSpoken: {
            type: Number,
            default: 0,
        },
        wordsListened: {
            type: Number,
            default: 0,
        },
        sentencesListened: {
            type: Number,
            default: 0,
        },
        wordsRead: {
            type: Number,
            default: 0,
        },
        sentencesRead: {
            type: Number,
            default: 0,
        },
        wordsWritten: {
            type: Number,
            default: 0,
        },
        sentencesWritten: {
            type: Number,
            default: 0,
        },
        timeSpentWithConversation: {
            type: Number,
            default: 0,
        },
    }
);

const UserCourseProgress = mongoose.model("UserCourseProgress", userCourseProgressSchema);

export default UserCourseProgress;