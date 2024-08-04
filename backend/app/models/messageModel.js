// messageModel.js
import mongoose from "mongoose";

const TextMessageSchema = new mongoose.Schema({
  user_Id: {
    type: mongoose.Schema.Types.ObjectId,
  },
  username: {
    type: String,
  },
  chatId: {
    type: String,
    required: true, // make it required but not unique
  },

  // messageId: {
  //   type: Number,
  //   unique: true,
  // },
  messageId:{
    type: mongoose.Schema.Types.ObjectId,
    unique: true,
  },

  timestamp: {
    type: Date,
    default: Date.now,
  },

  text: {
    type: String,
    required: true,
  },

  role: {
    type: String,
    required: true,
  },

  language: {
    type: String,
    required: true,
  },

  audioData: {
    type: Buffer,
  },
});

const AudioMessageSchema = new mongoose.Schema({
  user_Id: {
    type: mongoose.Schema.Types.ObjectId,
  },
  username: {
    type: String,
  },
  chatId: {
    type: String,
    required: true, // make it required but not unique
  },

  // messageId: {
  //   type: Number,
  //   unique: true,
  // },
  messageId:{
    type: mongoose.Schema.Types.ObjectId,
    unique: true,
  },
  
  timestamp: {
    type: Date,
    default: Date.now,
  },

  text: {
    type: String,
  },

  role: {
    type: String,
    required: true,
  },

  language: {
    type: String,
    required: true,
  },

  audioData: {
    type: Buffer,
  },
});

const Message = mongoose.model("user_messages", TextMessageSchema);
const AudioMessage = mongoose.model("user_audio", AudioMessageSchema);

export { Message, AudioMessage };
