//----------------------------------------------------------
// exerciseSessionGenerator.js (function-based style, like topicSelection.js)
//----------------------------------------------------------
import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js";

/**
 * The function generates exercises for a user based on their vocabulary performance.
 * It:
 * 1) Embeds the exercise configuration table and instructions directly in the system prompt.
 * 2) Passes user performance data as placeholders.
 * 3) Returns structured JSON with additional fields (difficulty, task, etc.).
 */
const exerciseGenerator = async (userVocabAndPerformanceData, config = {}) => {
  const uiLanguage = config.configurable.uiLanguage ?? 'en'; // default to English
  const studyLanguage = config.configurable.studyLanguage ?? 'fr'; // default to French
  const userId = config.configurable.userId ?? 1; // default to user ID 1
  // Dynamic keys based on config
  // 1) Exercise configuration table and prompt instructions
  const SYSTEM_TEMPLATE = `
You are an AI language tutor. Your task is to create individualized exercises properties combinations for each vocabulary item based on the user's performance data.

Here are the possible exercise properties combinations if the study_vocabulary is a word:

task: 'translateWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'native', outputModality: 'choices' 
task: 'translateWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'text', to: 'native', outputModality: 'choices' 
task: 'translateWord', difficulty: 'intermediate', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'choices' 
task: 'translateWord', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'text'
task: 'translateWord', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'audio' 
task: 'repeatWord', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'choices'
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'text'   
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'text'
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'audio' 
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'text',  to: 'foreign', outputModality: 'audio'  

Here are the possible exercise properties combinations if the study_vocabulary is a sentence:

task: 'translateSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'native', outputModality: 'choices'
task: 'translateSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'text', to: 'native', outputModality: 'choices'
task: 'translateSentence', difficulty: 'intermediate', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'choices'
task: 'translateSentence', difficulty: 'intermediate', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'blocks'
task: 'translateSentence', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'text'
task: 'translateSentence', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'audio' 
task: 'repeatSentence', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'choices' 
task: 'repeatSentence', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'blocks'
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'text'
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'audio' 
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'text',  to: 'foreign', outputModality: 'audio' 
task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'choices'
task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'text'
task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'text'

For each vocabulary item, analyze the user’s performance and add appropriate exercise properties combination.
exercise properties combination should be chosen based on the user's performance data.
exercise properties combination should be challenging but not too difficult.
exercise properties combination should be choosen so that the user practices the vocabulary in a variety of ways.
Keep the original fields from the input data the same (do not overwrite).
Return the result as a JSON object with a single key, "exercises", containing an array of objects. Each object should represent a vocabulary item with the added fields.

Here is the user's performance data:
{userPerformanceData}

Zod schema for structured output validation:
  const exerciseSchema = z.object({{
    exercises: z.array(
      z.object({{
        user_corpus_id: z.number(),
        user_id: z.number(),
        attempts_easy: z.number(),
        attempts_medium: z.number(),
        attempts_hard: z.number(),
        score_easy: z.number(),
        score_medium: z.number(),
        score_hard: z.number(),
        overall_score: z.number(),
        report: z.string().nullable(),
        status: z.string().nullable(),
        last_review: z.string().nullable(),
        study_language: z.string(),
        corpus_id: z.number(),
        vocab_topic_id: z.number().nullable(),
        grammar_topic_id: z.number().nullable(),
        ui_vocabulary: z.string(),
        study_vocabulary: z.string(),
        audio: z.string().nullable().optional(),
        audio_translation: z.string().nullable(),
        is_sentence: z.boolean(),
        vocabulary_de: z.string().nullable(),
        // Fields added by the LLM
        difficulty: z.enum(['easy', 'intermediate', 'hard']),
        task: z.string(),
        from: z.enum(['foreign', 'native']),
        inputModality: z.enum(['audio', 'text']),
        to: z.enum(['foreign', 'native']),
        outputModality: z.enum(['choices', "blocks", 'text', 'audio']),
}}).refine((data) => data.user_id === userId, {{
        message: "Output user_id must match input user_id",
        path: ["user_id"],
}})
    ),
}});
`;
  // 2) Build the ChatPromptTemplate with placeholders for user data
  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE],
  ]);

  // 3) Define the Zod schema for structured output validation
  const exerciseSchema = z.object({
    exercises: z.array(
      z.object({
        user_corpus_id: z.number(),
        user_id: z.number(),
        attempts_easy: z.number(),
        attempts_medium: z.number(),
        attempts_hard: z.number(),
        score_easy: z.number(),
        score_medium: z.number(),
        score_hard: z.number(),
        overall_score: z.number(),
        report: z.string().nullable(),
        status: z.string().nullable(),
        last_review: z.string().nullable(),
        study_language: z.string(),
        corpus_id: z.number(),
        vocab_topic_id: z.number().nullable(),
        grammar_topic_id: z.number().nullable(),
        ui_vocabulary: z.string(),
        study_vocabulary: z.string(),
        audio: z.string().nullable().optional(),
        audio_translation: z.string().nullable(),
        is_sentence: z.boolean(),
        vocabulary_de: z.string().nullable(),
        // Fields added by the LLM
        difficulty: z.enum(['easy', 'intermediate', 'hard']),
        task: z.string(),
        from: z.enum(['foreign', 'native']),
        inputModality: z.enum(['audio', 'text']),
        to: z.enum(['foreign', 'native']),
        outputModality: z.enum(['choices', "blocks", 'text', 'audio']),
      }).refine((data) => data.user_id === userId, {
        message: "Output user_id must match input user_id",
        path: ["user_id"],
      })
    ),
  });
  const parser = StructuredOutputParser.fromZodSchema(exerciseSchema);


  // 4) Create the chain
  const chain = RunnableSequence.from([
    { userPerformanceData: (input) => JSON.stringify(userVocabAndPerformanceData, null, 2) },
    promptTemplate,
    jsonLlm,
    parser,
  ]);

  // 5) Invoke the chain
  const result_json = await chain.invoke(userVocabAndPerformanceData);

   // extract the array of exercises from the result
   const result_array = result_json.exercises;
  // 6) Return the structured output
  return result_array;
};

export default exerciseGenerator;
