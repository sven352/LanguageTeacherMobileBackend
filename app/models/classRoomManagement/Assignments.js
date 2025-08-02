import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';

const assignmentSchema = new mongoose.Schema(
    {
        courseId: {
            type: ObjectId,
            required: true,
        },
        assignedBy: {
            type: ObjectId,
            required: true,
        },
        deadline: {
            type: Date,
            required: true,
        },
        instructions: {
            type: String,
            required: true,
        },
    },
    { timestamps: true }
);

const Assignment = mongoose.model('Assignment', assignmentSchema);