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

const lessonSchema = new mongoose.Schema(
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
    prompt: {
      type: String,
      required: false,
      trim: true,
    },
    uploads: [uploadSchema],
    vocabulary: [vocabularyItemSchema],
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
lessonSchema.index({ ownerId: 1, studyLanguage: 1 });
lessonSchema.index({ status: 1 });

const Lesson = mongoose.model("Lesson", lessonSchema);

export default Lesson;