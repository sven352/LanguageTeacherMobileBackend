import mongoose from "mongoose";
import { ObjectId } from "mongodb";

const classSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
        },
        subject: {
            type: String,
            required: true,
        },
        createdBy: {
            type: ObjectId,
            required: true,
        },
        teacherIds: {
            type: [ObjectId],
            default: [],
        },
        studentIds: {
            type: [ObjectId],
            default: [],
        },
        inviteCode: {
            type: String,
            required: true,
        },
        assignmentIds: {
            type: [ObjectId],
            default: [],
        },
        // corpusIds: [
        //     {
        //         type: ObjectId,
        //         ref: "Corpus", // This corresponds to the _id in the corpus table
        //     }
        // ],
    },
    { timestamps: true }
);
classSchema.index({ title: 1, subject: 1, createdBy: 1 }, { unique: true });

const Class = mongoose.model("Class", classSchema);

export default Class;