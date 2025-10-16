import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import databaseService from "../../databaseService.js";

const generateDraftRowSuggestion = async (state, config) => {
    const languageMapper = {
        "de": "German",
        "fr": "French",
        "us": "English",
        "gb": "English", 
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    }
    
    const { topicId, existingRows, contentType } = state;
    const userId = config.configurable.userId ?? 1;
    const uiLanguage = config.configurable.uiLanguage ?? 'de';
    const studyLanguage = config.configurable.studyLanguage ?? 'fr';
    
    const studyLanguageName = languageMapper[studyLanguage] || "French";
    const uiLanguageName = languageMapper[uiLanguage] || "German";

    // Get topic information
    const topicInfo = await databaseService.getTopicById(topicId);
    const topicName = topicInfo?.topicName || "Unknown Topic";
    const subTopic = topicInfo?.subTopic || "General";

    // Format existing rows for context
    const existingRowsText = existingRows.map(row => 
        `${row.studyText} | ${row.translationText}`
    ).join('\n');

    // Create the output parser
    const outputParser = StructuredOutputParser.fromZodSchema(
        z.object({
            suggestion: z.object({
                studyText: z.string().describe("The suggested text in the study language"),
                translationText: z.string().describe("The translation of the suggested text in the UI language")
            }).describe("A suggested new row that continues the pattern of existing rows")
        })
    );

    // Create the prompt template
    const promptTemplate = ChatPromptTemplate.fromTemplate(`
You are an intelligent language learning content generator. Your task is to suggest the next logical entry for a vocabulary/grammar table.

Context:
- Topic: {topicName} - {subTopic}
- Content Type: {contentType}
- Study Language: {studyLanguageName}
- UI Language: {uiLanguageName}

Existing entries in the table:
{existingRows}

Instructions:
1. Analyze the pattern in the existing entries
2. Generate a logical next entry that continues the sequence or pattern
3. For vocabulary: Continue with related words, numbers, or logical progressions
4. For grammar: Continue with related grammatical examples
5. Ensure the suggestion fits the topic and maintains educational value
6. The study text should be in {studyLanguageName}
7. The translation should be in {uiLanguageName}

Examples of good patterns:
- Numbers: un|eins, deux|zwei, trois|drei → quatre|vier
- Colors: rouge|rot, bleu|blau, vert|grün → jaune|gelb
- Verbs: je mange|ich esse, tu manges|du isst → il mange|er isst

{format_instructions}
`);

    // Create the chain
    const chain = RunnableSequence.from([
        promptTemplate,
        jsonLlm,
        outputParser
    ]);

    try {
        const result = await chain.invoke({
            topicName,
            subTopic,
            contentType,
            studyLanguageName,
            uiLanguageName,
            existingRows: existingRowsText,
            format_instructions: outputParser.getFormatInstructions()
        });

        console.log("Generated draft suggestion:", result);
        return result;
    } catch (error) {
        console.error("Error in draft suggestion generation:", error);
        // Fallback suggestion
        return {
            suggestion: {
                studyText: "",
                translationText: ""
            }
        };
    }
};

export default generateDraftRowSuggestion;