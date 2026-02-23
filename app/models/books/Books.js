import mongoose from "mongoose";

/**
 * Schema for subtopics within a topic
 * Each subtopic represents a list that contains vocabulary
 */
const subtopicSchema = new mongoose.Schema({
  subtopicTitle: {
    type: String,
    required: true,
    trim: true,
  },
  listId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "List",
    required: true,
  },
  order: {
    type: Number,
    default: 0,
  },
}, { _id: true });

/**
 * Schema for topics within a book
 * Each topic can contain multiple subtopics (lists)
 */
const topicSchema = new mongoose.Schema({
  topicTitle: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: false,
    trim: true,
  },
  subtopics: [subtopicSchema],
  order: {
    type: Number,
    default: 0,
  },
}, { _id: true });

/**
 * Main Books schema
 * Represents a vocabulary book containing topics and subtopics
 */
const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: false,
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
    topics: [topicSchema],
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
    },
    // Statistics
    totalLists: {
      type: Number,
      default: 0,
    },
    totalVocabulary: {
      type: Number,
      default: 0,
    },
    // Practice-related fields
    lastPracticedAt: {
      type: Date,
      required: false,
    },
    totalPracticeSessions: {
      type: Number,
      default: 0,
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
bookSchema.index({ ownerId: 1, studyLanguage: 1 });
bookSchema.index({ status: 1 });
bookSchema.index({ ownerId: 1, status: 1 });
bookSchema.index({ "topics.subtopics.listId": 1 });

// Virtual to get total number of subtopics
bookSchema.virtual("totalSubtopics").get(function() {
  return this.topics.reduce((total, topic) => total + topic.subtopics.length, 0);
});

// Method to add a topic
bookSchema.methods.addTopic = function(topicTitle, description = "") {
  const maxOrder = this.topics.length > 0 
    ? Math.max(...this.topics.map(t => t.order)) 
    : -1;
  
  this.topics.push({
    topicTitle,
    description,
    subtopics: [],
    order: maxOrder + 1
  });
  
  return this.topics[this.topics.length - 1];
};

// Method to add a subtopic to a topic
bookSchema.methods.addSubtopic = function(topicId, subtopicTitle, listId) {
  const topic = this.topics.id(topicId);
  if (!topic) {
    throw new Error("Topic not found");
  }
  
  const maxOrder = topic.subtopics.length > 0 
    ? Math.max(...topic.subtopics.map(s => s.order)) 
    : -1;
  
  topic.subtopics.push({
    subtopicTitle,
    listId,
    order: maxOrder + 1
  });
  
  this.totalLists = this.totalSubtopics;
  return topic.subtopics[topic.subtopics.length - 1];
};

// Method to remove a subtopic
bookSchema.methods.removeSubtopic = function(topicId, subtopicId) {
  const topic = this.topics.id(topicId);
  if (!topic) {
    throw new Error("Topic not found");
  }
  
  topic.subtopics.id(subtopicId).remove();
  this.totalLists = this.totalSubtopics;
};

// Method to remove a topic (and all its subtopics)
bookSchema.methods.removeTopic = function(topicId) {
  this.topics.id(topicId).remove();
  this.totalLists = this.totalSubtopics;
};

const Book = mongoose.model("Book", bookSchema);

export default Book;