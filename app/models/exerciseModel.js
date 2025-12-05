// C:\Users\was\Documents\Projects\LanguageTeacherMobileBackend\app\models\exerciseModel.js
import mongoose from "mongoose";

/**
 * Define a sub-schema for answer options (e.g., [{ text: "Ich bin Luc" }, { text: "Du schläfst" }])
 */
const AnswerOptionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
});

/**
 * Define a schema for individual question items (used in matching exercises)
 */
const MatchingQuestionItemSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
  solution: {
    type: String,
    required: true,
  },
  audio: String, // Optional audio for each item
  translation: String, // Optional, can mirror solution
});

/**
 * Define a schema for non-matching questions (e.g., cloze, translateSentence)
 * NEW UNIFORM FORMAT (as of Dec 2025):
 * All exercises now contain: foreign_audio, foreign_text, native_text
 * The frontend decides what to display based on exerciseType
 */
const QuestionSchema = new mongoose.Schema({
  // NEW UNIFORM FORMAT
  foreign_audio: String,    // Audio in study/foreign language (base64 or URL)
  foreign_text: String,     // Text in study/foreign language
  native_text: String,      // Text in native/UI language
  
  // LEGACY FIELDS (for backwards compatibility - to be phased out)
  text: String,
  audio: String,
  solution: String,
  translation: String,
  beforeBlank: String,
  afterBlank: String,
  answerOptions: [AnswerOptionSchema],
});

/**
 * Define the main Exercise schema
 */
const ExerciseSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  username: {
    type: String,
    required: true,
  },
  exercise_session_id: {
    type: String,
    required: true,
    unique: false,
  },
  corpus_id: {
    type: String,
    required: false,
  },
  vocab_topic_id: {
    type: String,
    required: false,
  },
  grammar_topic_id: {
    type: String,
    required: false,
  },
  task: {
    type: String, // e.g., "wordMatching", "sentenceMatching", "cloze"
    required: true,
  },
  exerciseType: {
    type: String,
    enum: [
      "read_translate",
      "listen_translate",
      "repeat_after_me",
      "translate_speak",
      "read_out_loud",
      "translate_write",
      "transcribe"
    ],
  },
  inputModality: {
    type: String, // e.g., "text", "audio", "cloze", "matching"
    required: true,
  },
  outputModality: {
    type: String, // e.g., "keyboard", "choices", "matching"
    required: true,
  },
  question: {
    type: mongoose.Schema.Types.Mixed, // Allow flexibility for array or single object
    required: true,
    validate: {
      validator: function (v) {
        if (Array.isArray(v)) {
          // For matching exercises, expect an array of MatchingQuestionItemSchema
          return v.every((item) =>
            typeof item === "object" && "text" in item && "solution" in item
          );
        }
        // For other exercises, expect a single object
        if (typeof v !== "object") {
          return false;
        }
        
        // Check for NEW UNIFORM FORMAT (foreign_text and native_text)
        const hasUniformFormat = "foreign_text" in v && "native_text" in v;
        
        // Check for LEGACY FORMAT (text, beforeBlank, or afterBlank)
        const hasLegacyFormat = "text" in v || "beforeBlank" in v || "afterBlank" in v;
        
        // Accept either format
        return hasUniformFormat || hasLegacyFormat;
      },
      message: "Question must be a valid object (with foreign_text/native_text or legacy fields) or array of matching items",
    },
  },
  userAnswerText: {
    type: String,
    required: false,
  },
  userAnswerAudio: {
    type: String,
    required: false,
  },
  correct: {
    type: Boolean,
    required: false,
  },
  mistake: {
    type: String,
    required: false,
  },
  lastAttemptAt: {
    type: Date,
    required: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Exercise = mongoose.model("Exercise", ExerciseSchema);

export default Exercise;