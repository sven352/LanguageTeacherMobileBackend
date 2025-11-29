import mongoose from "mongoose";

const vocabularyItemSchema = new mongoose.Schema({
  studyLanguageText: {
    type: String,
    required: true,
  },
  studyLanguageAudio: {
    type: String,
    required: false,
  },
  translationText: {
    type: String,
    required: true,
  },
  translationAudio: {
    type: String,
    required: false,
  },
  category: {
    type: String,
    enum: ["mandatory", "optional", "supplementary"],
    default: "mandatory",
  },
  itemType: {
    type: String,
    enum: ["word", "sentence"],
    required: true,
    default: "word",
  },
  notes: {
    type: String,
    required: false,
  },
}, { _id: true });

const uploadSchema = new mongoose.Schema({
  uri: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ["image", "document"],
    required: true,
  },
  mimeType: {
    type: String,
    required: false,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: true });

const assignmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    studyLanguage: {
      type: String,
      required: true,
      trim: true,
    },
    knownLanguage: {
      type: String,
      required: true,
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    lessonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lesson",
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    prompt: {
      type: String,
      required: false,
      trim: true,
    },
    uploads: [uploadSchema],
    vocabulary: [vocabularyItemSchema],
    status: {
      type: String,
      enum: ["active", "completed", "archived"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
assignmentSchema.index({ classId: 1, status: 1 });
assignmentSchema.index({ ownerId: 1 });
assignmentSchema.index({ lessonId: 1 });

const Assignment = mongoose.model("Assignment", assignmentSchema);

export default Assignment;
