import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "./tutor/model.js";
import synthesizeAndStoreAudio from "./audioService.js";

// Helper function to generate vocabulary text only (no audio) - for preview
const generateVocabTextOnlyFromPrompt = async (prompt, uploads, studyLanguage, knownLanguage) => {
    const languageMapper = {
        "de": "German",
        "fr": "French",
        "en": "English",
        "us": "English",
        "gb": "English",
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    };

    const studyLanguageText = languageMapper[studyLanguage] || studyLanguage;
    const knownLanguageText = languageMapper[knownLanguage] || knownLanguage;

    // Build context from uploads
    let uploadContext = "";
    if (uploads && uploads.length > 0) {
        uploadContext = `\n\nThe user has uploaded ${uploads.length} file(s) for additional context:\n`;
        uploads.forEach((upload, index) => {
            uploadContext += `${index + 1}. ${upload.name} (${upload.type})\n`;
        });
        uploadContext += "\nConsider these materials when generating the vocabulary list.";
    }

    const SYSTEM_TEMPLATE = `You are an expert language teacher creating a vocabulary lesson.
    
The user wants to learn ${studyLanguageText} and already knows ${knownLanguageText}.

User's request/prompt:
{prompt}
{uploadContext}

Your task is to generate a comprehensive vocabulary list based on the user's request. 
Create practical, useful vocabulary that the learner can immediately apply in real-world situations.

IMPORTANT Guidelines:
- Generate vocabulary items that are relevant to the topic described in the prompt
- Focus on practical, everyday vocabulary that learners can use in conversations
- Include a mix of words, common phrases, and useful expressions
- All vocabulary should be appropriate for language learners
- Provide accurate translations
- NEVER include grammar terminology (like "sujet", "verbe", "objet") as vocabulary words
- NEVER use placeholders like "...", "[name]", or similar in phrases
- Phrases should be complete, real-life examples
- If no indication is given on how long the list should be, generate around 15-25 vocabulary items

Format your response in JSON format with the following structure:
- words: Array of objects, each containing:
  - studyLanguageText: the word in ${studyLanguageText}
  - translationText: the translation in ${knownLanguageText}
- phrases: Array of objects, each containing:
  - studyLanguageText: the phrase/sentence in ${studyLanguageText}
  - translationText: the translation in ${knownLanguageText}`;

    const parser = StructuredOutputParser.fromZodSchema(
        z.object({
            words: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
            })).optional(),
            phrases: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
            })).optional(),
        })
    );

    const promptTemplate = ChatPromptTemplate.fromMessages([
        ["system", SYSTEM_TEMPLATE],
    ]);

    const chain = RunnableSequence.from([
        {
            prompt: (i) => i.prompt,
            uploadContext: (i) => i.uploadContext,
        },
        promptTemplate,
        jsonLlm,
        parser,
    ]);

    console.log("Generating vocabulary preview from prompt and uploads...");
    const start = new Date();

    const response = await chain.invoke({
        prompt: prompt || "Generate general vocabulary for beginners",
        uploadContext: uploadContext,
    });

    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);
    console.log(`Vocabulary preview generated in ${seconds} seconds`);
    console.log("Generated vocabulary items:", response.words?.length || 0, "words,", response.phrases?.length || 0, "phrases");

    // Transform to simple format without audio
    const vocabularyItems = [];

    // Process words
    if (response.words) {
        for (const word of response.words) {
            vocabularyItems.push({
                studyLanguageText: word.studyLanguageText,
                translationText: word.translationText,
                category: "mandatory",
                itemType: "word",
            });
        }
    }

    // Process phrases
    if (response.phrases) {
        for (const phrase of response.phrases) {
            vocabularyItems.push({
                studyLanguageText: phrase.studyLanguageText,
                translationText: phrase.translationText,
                category: "mandatory",
                itemType: "sentence",
            });
        }
    }

    console.log(`Total vocabulary items created (text only): ${vocabularyItems.length}`);
    return vocabularyItems;
};

// Helper function to generate vocabulary from prompt and uploads (with audio)
const generateVocabListFromPromptAndUploads = async (prompt, uploads, studyLanguage, knownLanguage) => {
    const languageMapper = {
        "de": "German",
        "fr": "French",
        "en": "English",
        "us": "English",
        "gb": "English",
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    };

    const studyLanguageText = languageMapper[studyLanguage] || studyLanguage;
    const knownLanguageText = languageMapper[knownLanguage] || knownLanguage;

    // Build context from uploads
    let uploadContext = "";
    if (uploads && uploads.length > 0) {
        uploadContext = `\n\nThe user has uploaded ${uploads.length} file(s) for additional context:\n`;
        uploads.forEach((upload, index) => {
            uploadContext += `${index + 1}. ${upload.name} (${upload.type})\n`;
        });
        uploadContext += "\nConsider these materials when generating the vocabulary list.";
    }

    const SYSTEM_TEMPLATE = `You are an expert language teacher creating a vocabulary lesson.
    
The user wants to learn ${studyLanguageText} and already knows ${knownLanguageText}.

User's request/prompt:
{prompt}
{uploadContext}

Your task is to generate a comprehensive vocabulary list based on the user's request. 
Create practical, useful vocabulary that the learner can immediately apply in real-world situations.

IMPORTANT Guidelines:
- Generate vocabulary items that are relevant to the topic described in the prompt
- Focus on practical, everyday vocabulary that learners can use in conversations
- Include a mix of words, common phrases, and useful expressions
- The words should include the correct article where applicable
- All vocabulary should be appropriate for language learners
- Provide accurate translations
- NEVER include grammar terminology (like "sujet", "verbe", "objet") as vocabulary words
- NEVER use placeholders like "...", "[name]", or similar in phrases
- Phrases should be complete, real-life examples
- If no indication is given on how long the list should be, generate around 15-25 vocabulary items

Format your response in JSON format with the following structure:
- words: Array of objects, each containing:
  - studyLanguageText: the article and the word in ${studyLanguageText}
  - translationText: the translation in ${knownLanguageText}
- phrases: Array of objects, each containing:
  - studyLanguageText: the phrase/sentence in ${studyLanguageText}
  - translationText: the translation in ${knownLanguageText}`;

    const parser = StructuredOutputParser.fromZodSchema(
        z.object({
            words: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
            })).optional(),
            phrases: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
            })).optional(),
        })
    );

    const promptTemplate = ChatPromptTemplate.fromMessages([
        ["system", SYSTEM_TEMPLATE],
    ]);

    const chain = RunnableSequence.from([
        {
            prompt: (i) => i.prompt,
            uploadContext: (i) => i.uploadContext,
        },
        promptTemplate,
        jsonLlm,
        parser,
    ]);

    console.log("Generating vocabulary from prompt and uploads...");
    const start = new Date();

    const response = await chain.invoke({
        prompt: prompt || "Generate general vocabulary for beginners",
        uploadContext: uploadContext,
    });

    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);
    console.log(`Vocabulary generated in ${seconds} seconds`);
    console.log("Generated vocabulary items:", response.words?.length || 0, "words,", response.phrases?.length || 0, "phrases");

    // Transform to lesson vocabulary schema format and generate audio
    const vocabularyItems = [];

    // Process words
    if (response.words) {
        for (const word of response.words) {
            try {
                const studyAudio = await synthesizeAndStoreAudio(studyLanguage, word.studyLanguageText);
                const translationAudio = await synthesizeAndStoreAudio(knownLanguage, word.translationText);
                
                vocabularyItems.push({
                    studyLanguageText: word.studyLanguageText,
                    studyLanguageAudio: studyAudio,
                    translationText: word.translationText,
                    translationAudio: translationAudio,
                    category: "mandatory",
                    itemType: "word",
                });
            } catch (error) {
                console.error(`Failed to generate audio for word: ${word.studyLanguageText}`, error);
                // Still add the item without audio
                vocabularyItems.push({
                    studyLanguageText: word.studyLanguageText,
                    translationText: word.translationText,
                    category: "mandatory",
                    itemType: "word",
                });
            }
        }
    }

    // Process phrases
    if (response.phrases) {
        for (const phrase of response.phrases) {
            try {
                const studyAudio = await synthesizeAndStoreAudio(studyLanguage, phrase.studyLanguageText);
                const translationAudio = await synthesizeAndStoreAudio(knownLanguage, phrase.translationText);
                
                vocabularyItems.push({
                    studyLanguageText: phrase.studyLanguageText,
                    studyLanguageAudio: studyAudio,
                    translationText: phrase.translationText,
                    translationAudio: translationAudio,
                    category: "mandatory",
                    itemType: "sentence",
                });
            } catch (error) {
                console.error(`Failed to generate audio for phrase: ${phrase.studyLanguageText}`, error);
                // Still add the item without audio
                vocabularyItems.push({
                    studyLanguageText: phrase.studyLanguageText,
                    translationText: phrase.translationText,
                    category: "mandatory",
                    itemType: "sentence",
                });
            }
        }
    }

    console.log(`Total vocabulary items created: ${vocabularyItems.length}`);
    return vocabularyItems;
};

// Helper function to add audio to vocabulary items
const addAudioToVocabularyItems = async (vocabularyItems, studyLanguage, knownLanguage) => {
    console.log(`Generating audio for ${vocabularyItems.length} vocabulary items...`);
    const start = new Date();
    
    const itemsWithAudio = [];

    for (const item of vocabularyItems) {
        try {
            let studyAudio = null;
            let translationAudio = null;

            // Generate study language audio
            if (item.studyLanguageText) {
                try {
                    studyAudio = await synthesizeAndStoreAudio(studyLanguage, item.studyLanguageText);
                } catch (error) {
                    console.error(`Failed to generate study language audio for: ${item.studyLanguageText}`, error);
                }
            }

            // Generate translation audio
            if (item.translationText) {
                try {
                    translationAudio = await synthesizeAndStoreAudio(knownLanguage, item.translationText);
                } catch (error) {
                    console.error(`Failed to generate translation audio for: ${item.translationText}`, error);
                }
            }

            itemsWithAudio.push({
                ...item,
                studyLanguageAudio: studyAudio,
                translationAudio: translationAudio,
            });
        } catch (error) {
            console.error(`Failed to process item:`, error);
            // Still add the item without audio
            itemsWithAudio.push(item);
        }
    }

    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);
    console.log(`Audio generation completed in ${seconds} seconds`);
    return itemsWithAudio;
};

export default {
    generateVocabTextOnlyFromPrompt,
    generateVocabListFromPromptAndUploads,
    addAudioToVocabularyItems,
};
