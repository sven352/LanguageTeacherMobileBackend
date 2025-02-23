// app/services/tutor/nodes/evaluateUserAnswer.js

import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js";

/**
 * Evaluate a user's answer with LLM.
 *
 * @param {Object} exercise - The exercise object, containing e.g. exercise.question.solution
 * @param {string} userAnswer - The answer user typed or spoke
 * @param {Object} config - Additional config, e.g. { uiLanguage, studyLanguage, etc. } (optional)
 * @returns {Promise<{ isCorrect: boolean, feedback: string }>}
 */
const evaluateUserAnswer = async (exercise, userAnswer, config = {}) => {
  const correctSolution = exercise?.question?.solution || "";

  // 1) Construct a system prompt with placeholders
  const SYSTEM_TEMPLATE = `
You are a language tutor. The user was asked to produce the following solution:
SOLUTION: "{{solution}}"
The user gave this answer: "{{userAnswer}}"

Check:
1) Is the user's answer correct or acceptable, even if it's not identical to the solution?
2) If not exactly correct, provide a short explanation or suggestion.

Return JSON: { "isCorrect": boolean, "feedback": string }
  `;

  // 2) Build the final prompt
  const prompt = SYSTEM_TEMPLATE
    .replace("{{solution}}", correctSolution)
    .replace("{{userAnswer}}", userAnswer);

  // 3) Define a Zod schema for the LLM's JSON output
  const answerEvaluationSchema = z.object({
    isCorrect: z.boolean(),
    feedback: z.string(),
  });

  const parser = StructuredOutputParser.fromZodSchema(answerEvaluationSchema);

  // 4) Build a chain using `RunnableSequence`
  const chain = RunnableSequence.from([
    () => prompt, // No key-value placeholders needed if we directly supply prompt
    jsonLlm,      // Your LLM runnable
    parser,       // Parse the JSON into { isCorrect, feedback }
  ]);

  // 5) Run the chain
  const result = await chain.invoke({});
  // result = { isCorrect: true/false, feedback: "...some explanation..." }

  return result;
};

export default evaluateUserAnswer;
