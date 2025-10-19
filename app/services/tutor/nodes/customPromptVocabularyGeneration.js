import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";

const customPromptVocabularyGeneration = async (state, config) => {
    const languageMapper = {
        "de": "German",
        "fr": "French",
        "us": "English",
        "gb": "English",
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    }
    
    const { customPrompt, contentType } = state;
    const userId = config.configurable.userId ?? 1 // TODO get from config
    const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
    const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A1' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A1' // TODO get from config

    console.log("Custom prompt vocabulary generation for:", customPrompt);

    const SYSTEM_TEMPLATE = `You are an expert personal language teacher specializing in custom vocabulary generation.
    The user has provided specific instructions for what kind of vocabulary they want to learn.
    
    USER'S CUSTOM INSTRUCTIONS: "${customPrompt}"
    
    Your task is to generate exactly 5 ${contentType === 'vocabulary' ? 'vocabulary items' : 'grammar items'} that fulfill the user's request.
    
    IMPORTANT GUIDELINES:
    - Follow the user's instructions precisely while maintaining educational quality
    - Ensure all content is appropriate for language learning level: {userLevel}
    - Generate practical, useful ${contentType} that can be used in real conversations
    - Focus on everyday, practical language that learners can immediately use
    
    QUALITY REQUIREMENTS FOR VOCABULARY:
    - Under "words" there should NEVER be names of people or conjugated verbs (e.g. mange, suis etc.)
    - NEVER include grammar terminology such as "sujet", "verbe", "objet" etc. as vocabulary words
    - Phrases should always be concrete and complete (NEVER include placeholders like "...", "[Name]" or similar)
    - NEVER use slashes "/", use separate entries instead
    - All sentences should be real-life, useful sentences for everyday situations
    
    QUALITY REQUIREMENTS FOR GRAMMAR:
    - Focus on practical grammar patterns and conjugations
    - Include common usage examples that learners encounter frequently
    - Ensure conjugations include pronouns (e.g. "je parle", "tu parles")
    
    Generate content in {studyLanguageText} with translations in {identifierLanguageText}.
    
    Format your response in JSON format with the following keys:    
    - words (list[]; [word, translation][]): List of lists. Each contains the word in {studyLanguageText} and its translation in {identifierLanguageText}.
    - conjugations (list[]; [conjugation, translation][]): List of lists. Each contains the conjugation in {studyLanguageText} and its translation in {identifierLanguageText}. Always include pronouns.
    - phrases: (str[]): Complete phrases and sentences in {studyLanguageText} only. Focus on practical, everyday usage.
  `

    const parser = StructuredOutputParser.fromZodSchema(
        z.object({
            words: z.array(z.array(z.string())),
            conjugations: z.array(z.array(z.string())).optional(),
            phrases: z.array(z.string()).optional(),
        })
    )

    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["system", SYSTEM_TEMPLATE], // system message
    ])

    const chain = RunnableSequence.from([
      {
        customPrompt: (i) => i.customPrompt,
        userLevel: (i) => i.userLevel,
        studyLanguageText: (i) => i.studyLanguageText,
        identifierLanguageText: (i) => i.identifierLanguageText,
      },
      promptTemplate,
      jsonLlm,    
      parser
    ])

    // Determine user level for context
    const userLevel = contentType === 'vocabulary' ? userVocabularyLevel : userGrammarLevel;
    
    // Set up language mappings
    const identifierLanguageText = languageMapper[studyLanguage === "de" ? "us" : "de"];
    const studyLanguageText = languageMapper[studyLanguage];
    
    console.log("Study language:", studyLanguageText, "UI language:", identifierLanguageText);
    console.log("User level:", userLevel, "Content type:", contentType);

    // Start timing
    let start = new Date();
    console.log("Starting custom prompt vocabulary generation...");
    
    const response = await chain.invoke({
        customPrompt: customPrompt,
        userLevel: userLevel,
        studyLanguageText: studyLanguageText,
        identifierLanguageText: identifierLanguageText,
    });

    // Generate prompt as string for logging
    const prompt_as_string = await promptTemplate.format({
        customPrompt: customPrompt,
        userLevel: userLevel,
        studyLanguageText: studyLanguageText,
        identifierLanguageText: identifierLanguageText,
    });

    // Stop timing
    let end = new Date() - start;
    let seconds = Math.floor(end / 1000);
    console.log("############ Custom Prompt Vocabulary Generation ############");
    console.log("Generated vocabulary in", seconds, "seconds");
    console.log("Custom prompt:", customPrompt);
    console.log("Generated content:", JSON.stringify(response, null, 2));

    // Return the vocabulary in the expected format
    return { vocabulary: response };
};

export default customPromptVocabularyGeneration;