import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import { z } from "zod";
import jsonLlm from "./tutor/model.js";

/**
 * Evaluates which vocabulary items were used in a conversation turn
 * Returns items with usage type: studentUsedCorrect, studentUsedIncorrect, or botExposed
 */
async function evaluateVocabularyUsage(
  vocabularyItems,
  studentMessage,
  botMessage,
  studyLanguage,
  uiLanguage
) {
  const languageMapper = {
    de: "German",
    fr: "French",
    us: "English",
    gb: "English",
    es: "Spanish",
    it: "Italian",
    pt: "Portuguese",
  };

  const studyLanguageText = languageMapper[studyLanguage] || studyLanguage;
  const uiLanguageText = languageMapper[uiLanguage] || uiLanguage;

  // Format vocabulary items for the prompt
  const vocabListText = vocabularyItems
    .map(
      (item, idx) =>
        `${idx + 1}. "${item.studyLanguageText}" (${item.translationText}) - ID: ${item._id}`
    )
    .join("\n");

  const SYSTEM_TEMPLATE = `You are a language learning assistant analyzing vocabulary usage in a conversation.

Study Language: ${studyLanguageText}
UI Language: ${uiLanguageText}

Vocabulary List:
${vocabListText}

Student Message: "${studentMessage}"
Bot Message: "${botMessage}"

Your task is to identify which vocabulary items from the list were used in this conversation turn.

For the STUDENT message, determine if vocabulary items were:
- Used CORRECTLY (proper grammar, spelling, context)
- Used INCORRECTLY (wrong grammar, spelling mistakes, wrong context)

For the BOT message, identify which vocabulary items the student was EXPOSED to.

Consider:
- Different forms of the word (conjugations, plural, gender variations)
- Partial matches (e.g., "parle" matches "parler")
- Context and meaning (not just exact string matching)

Return a JSON object with three arrays:
- studentUsedCorrect: [vocabularyItemIds] - items used correctly by student
- studentUsedIncorrect: [vocabularyItemIds] - items used incorrectly by student
- botExposed: [vocabularyItemIds] - items the student was exposed to in bot's message

{format_instructions}`;

  const parser = StructuredOutputParser.fromZodSchema(
    z.object({
      studentUsedCorrect: z
        .array(z.string())
        .describe("Vocabulary item IDs used correctly by the student"),
      studentUsedIncorrect: z
        .array(z.string())
        .describe("Vocabulary item IDs used incorrectly by the student"),
      botExposed: z
        .array(z.string())
        .describe("Vocabulary item IDs the student was exposed to in bot's message"),
    })
  );

  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE],
  ]);

  const chain = RunnableSequence.from([
    {
      format_instructions: () => parser.getFormatInstructions(),
    },
    promptTemplate,
    jsonLlm,
    parser,
  ]);

  try {
    console.log("[VocabEval] Evaluating vocabulary usage...");
    const start = Date.now();
    
    const response = await chain.invoke({});
    
    const duration = Date.now() - start;
    console.log(`[VocabEval] Evaluation completed in ${duration}ms`);
    console.log("[VocabEval] Results:", {
      correct: response.studentUsedCorrect.length,
      incorrect: response.studentUsedIncorrect.length,
      exposed: response.botExposed.length,
    });

    return response;
  } catch (error) {
    console.error("[VocabEval] Error evaluating vocabulary usage:", error);
    return {
      studentUsedCorrect: [],
      studentUsedIncorrect: [],
      botExposed: [],
    };
  }
}

export default evaluateVocabularyUsage;
