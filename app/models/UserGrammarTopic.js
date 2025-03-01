import mongoose from "mongoose";

const userGrammarTopicSchema = new mongoose.Schema(
    {
        user_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        study_language: {
            type: String,
            required: true,
        },
        grammar_topic_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "GrammarTopic",
            required: true,
        },
        attempts_easy: {
            type: Number,
            required: false,
        },
        attempts_medium: {
            type: Number,
            required: false,
        },
        attempts_hard: {
            type: Number,
            required: false,
        },
        report: {
            type: String,
            required: false,
        },
        status: {
            type: String,
            required: false,
        },
        last_attempt: {
            type: Date,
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

const UserGrammarTopic = mongoose.model("User_Grammar_Topic", userGrammarTopicSchema);

export default UserGrammarTopic;

/*
UserGrammarTopic

This table stores the user's grammar topics for each study language. 
The user's grammar topics are organized by user ID, study language, grammar topic ID, attempts (easy, medium, hard), report, status, last attempt, created date, and updated date.

user_id: the ID of the user
study_language: the language of the grammar topics
grammar_topic_id: the ID of the grammar topic (_id in GrammarTopic)
attempts_easy: the number of attempts for the easy level
attempts_medium: the number of attempts for the medium level
attempts_hard: the number of attempts for the hard level
report: the report of the user's performance
status: the status of the user's progress
last_attempt: the date and time of the last attempt
createdAt: the date and time when the user's grammar topic was created
updatedAt: the date and time when the user's grammar topic was last updated
*/
