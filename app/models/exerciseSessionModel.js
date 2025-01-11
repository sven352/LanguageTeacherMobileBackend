// models/exerciseModel.js
import mongoose from "mongoose";

/**
 * Define a sub-schema for answer options
 * (e.g. [{ text: "Ich bin Luc" }, { text: "Du schläfst" }])
 */
const AnswerOptionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
});

/**
 * Define a schema for the question part of the exercise.
 * Fields like 'beforeBlank'/'afterBlank' appear in fill-in-the-blank tasks
 * and can remain empty/undefined for other tasks.
 */
const QuestionSchema = new mongoose.Schema({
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
const Exercise = new mongoose.Schema({
  task: {
    type: String, // e.g. "translateSentence"
    required: true,
  },
  inputModality: {
    type: String, // e.g. "text", "audio", "cloze"
    required: true,
  },
  outputModality: {
    type: String, // e.g. "keyboard", "choices"
    required: true,
  },
  question: {
    type: QuestionSchema,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});




const ExerciseSchema = Exercise.schema;

const ExerciseSessionSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // if you have a User model
    required: true,
  },
  username: {
    type: String,
    required: true,
  },
  // We can store session ID as a string or an ObjectId
  exercise_session_id: {
    type: String,
    required: true,
    unique: true,
  },
  exercises: {
    // Embedding all generated exercises as subdocuments
    type: [ExerciseSchema],
    default: [],
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

const ExerciseSession = mongoose.model("ExerciseSession", ExerciseSessionSchema);

export default ExerciseSession;
