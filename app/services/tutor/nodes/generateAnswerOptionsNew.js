import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js";

/**
 * Generate answer options for a single exercise using an LLM.
 *
 * @param {Object} exerciseJson - the partial JSON describing the exercise
 *   e.g. {
 *     "task": "translateSentence",
 *     "question": {
 *       "text": "...",
 *       "solution": "...",
 *       "translation": "...",
 *       "answerOptions": null
 *     }
 *     ... etc ...
 *   }
 *
 * @param {Object} config - config object (uiLanguage, studyLanguage, etc.)
 * @returns {Promise<Array>} - e.g. [{ text: "distractor1" }, { text: "distractor2" }, { text: "correctAnswer" }]
 */
const generateAnswerOptions = async (exerciseJson, config = {}) => {
  // For demonstration, we’ll do something akin to your other chunk generators
  // by constructing a prompt with the partial `exerciseJson` and letting the LLM
  // produce “distractors” or “alternative solutions.”

  // The system prompt can include your instructions:
  const SYSTEM_TEMPLATE = `
You are a language tutor. Given the user's exercise JSON, your task is to generate distractors or alternative answer options for this question.
The solution has to be one of the answer options.

each object contains the key "text" with the string value of the answer option.
Return an object with a single key "answerOptions" that is an array of strings. Example:

\`\`\`json
{{
  "answerOptions": [
    {{
      "text": "option1"
    }},
    {{
      "text": "option2"
    }},
    {{
      "text": "option3"
    }},
    {{
      "text": "option4"
    }}
  ]
}}
\`\`\

Here is the exercise JSON:
{exerciseJson}
`;

  // Create a ChatPromptTemplate
  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE],
  ]);

  // Zod schema to parse the output
  // If you want an array of objects with a "text" key:
  const answerOptionsSchema = z.object({
    answerOptions: z.array(
      z.object({
        text: z.string(),
      })
    ),
  });

  const parser = StructuredOutputParser.fromZodSchema(answerOptionsSchema);

  // Build the chain
  const chain = RunnableSequence.from([
    { exerciseJson: () => JSON.stringify(exerciseJson) },
    promptTemplate,
    jsonLlm,
    parser,
  ]);

  // Run it
  const result = await chain.invoke({});
  // result should look like: { answerOptions: ["optionA", "optionB", "optionC"] }

  // Return the array. Or you could return the entire object with key `answerOptions`.
  console.log("result.answerOptions: ", result.answerOptions);
  return result.answerOptions;
};

export default generateAnswerOptions;
