
`You are a language tutor. Create a fill-in-the-blank (cloze) exercise based on the user's vocab item.

Must return JSON with shape:
\`\`\`json
{{
  "clozeText": "string with one blank",
  "answerOptions": [
    {{ "text": "..." }},
    {{ "text": "..." }}
  ],
  "solution": "one of the answerOptions"
}}
\`\`\`

Here is the vocabulary item:
{vocabJson}
`;

// ### Rules:
// - Choose **one** word in the sentence to be the blank solution.
// - Split the sentence into **beforeBlank** (text before the blank) and **afterBlank** (text after the blank).
// - Ensure the **solution** word is part of the original sentence.
// - Provide at least **three distractor words** that are grammatically valid.
   

import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js";

/**
 * Generate a cloze exercise for a single vocab item using LLM.
 */
const generateClozeGame = async (vocab, config = {}) => {
  // Use String.raw to avoid extra escaping issues.
  const SYSTEM_TEMPLATE = String.raw`
  You are a language tutor. Create a fill-in-the-blank (cloze) exercise.
  
  Return valid JSON in the shape:
  
  \`\`\`json
  {{
    "beforeBlank": "text before the blank",
    "afterBlank": "text after the blank",
    "solution": "a correct answer word",
    "answerOptions": [
      {{ "text": "..." }},
      {{ "text": "..." }},
      {{ "text": "..." }}
    ]
}}
  \`\`\`
  
  The user’s vocabulary item is:
  {vocabJson}
  `;
  
  

  // Zod schema for the expected shape
  const clozeSchema = z.object({
    beforeBlank: z.string(),
    afterBlank: z.string(),
    answerOptions: z.array(z.object({ text: z.string() })),
    solution: z.string(),
  });
  

  const parser = StructuredOutputParser.fromZodSchema(clozeSchema);

  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE],
  ]);

  const chain = RunnableSequence.from([
    { vocabJson: () => JSON.stringify(vocab) },
    promptTemplate,
    jsonLlm,
    parser,
  ]);

  const result = await chain.invoke({});
  return result; // => { clozeText, answerOptions, solution }
};

export default generateClozeGame;
