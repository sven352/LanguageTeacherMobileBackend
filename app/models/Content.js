import mongoose from "mongoose";

const contentSchema = new mongoose.Schema(
    {
        study_language: {
            type: String,
            required: true,
        },
        text: {
            type: String,
            required: true,
        },
        translation_context: {
            type: String,
            required: false,
        },
        audio_url: {
            type: String,
            required: false,
        },
        image_url: {
            type: String,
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

const Content = mongoose.model("Content", contentSchema);

export default Content;