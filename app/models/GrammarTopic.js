import mongoose from "mongoose";

const grammarTopicSchema = new mongoose.Schema(
    {
        study_language: {
            type: String,
            required: true,
        },
        cefr_level: {
            type: String,
            enum: ["A0", "A1", "A2", "B1", "B2", "C1", "C2"],
            required: true,
        },
        cefr_sublevel: {
            type: String,
            enum: ["A0", "A1.1", "A1.2", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1", "B2.2", "C1.1", "C1.2", "C2.1", "C2.2"],
            required: true,
        },
        grammar_category: {
            type: String,
            default: "General",
            required: true,
        },
        grammar_topic: {
            type: String,
            required: true,
        },
        grammar_subtopic: {
            type: String,
            required: true,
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

const GrammarTopic = mongoose.model("Grammar_Topic", grammarTopicSchema);

export default GrammarTopic;


/*
GrammarTopic

This table stores the grammar topics for each study language. The grammar topics are organized by CEFR level, CEFR sublevel, grammar category, grammar topic, and grammar subtopic. 

study_language: the language of the grammar topics
cefr_level: the CEFR level of the grammar topic (A0, A1, A2, B1, B2, C1, C2)
cefr_sublevel: the CEFR sublevel of the grammar topic (A0, A1.1, A1.2, A2.1, A2.2, B1.1, B1.2, B2.1, B2.2, C1.1, C1.2, C2.1, C2.2)
grammar_category: the category of the grammar topic (e.g., General, Verbs, Nouns, Adjectives, Adverbs, Pronouns, Prepositions, Conjunctions, Interjections)
grammar_topic: the main topic of the grammar topic
grammar_subtopic: the subtopic of the grammar topic
createdAt: the date and time when the grammar topic was created
updatedAt: the date and time when the grammar topic was last updated
*/
    