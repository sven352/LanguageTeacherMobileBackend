import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "./tutor/model.js";
import synthesizeAndStoreAudio from "./audioService.js";
import { createTableOfContentsPrompt } from "../data/prompts.js";

// Constants
const LANGUAGE_MAPPER = {
    "de": "German",
    "fr": "French",
    "en": "English",
    "us": "English",
    "gb": "English",
    "es": "Spanish",
    "it": "Italian",
    "pt": "Portuguese",
};

const DEFAULT_VOCAB_ITEMS_COUNT = "10";

// Helper function to map language code to readable name
const getLanguageName = (languageCode) => {
    return LANGUAGE_MAPPER[languageCode] || languageCode;
};

// Helper function to build upload context string
const buildUploadContext = (uploads) => {
    if (!uploads || uploads.length === 0) {
        return "";
    }

    let context = `\n\nThe user has uploaded ${uploads.length} file(s) for additional context:\n`;
    uploads.forEach((upload, index) => {
        context += `${index + 1}. ${upload.name} (${upload.type})\n`;
    });
    context += "\nConsider these materials when generating the vocabulary list.";
    return context;
};

// Helper function to create the system template
const createSystemTemplate = (studyLanguageText, knownLanguageText, includeArticle = false, vocabularyCount = null) => {
    const articleInstruction = includeArticle 
        ? "- The words should include the correct article where applicable!"
        : "";

    const wordFormatInstruction = includeArticle
        ? `  - studyLanguageText: the article and the word in ${studyLanguageText}`
        : `  - studyLanguageText: the word in ${studyLanguageText}`;

    const countInstruction = vocabularyCount
        ? `Generate approximately ${vocabularyCount} vocabulary items in total.`
        : `If no indication is given on how long the list should be, generate around ${DEFAULT_VOCAB_ITEMS_COUNT} vocabulary items`;

    return `You are an expert language teacher creating a vocabulary lesson.
    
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
${articleInstruction}
- All vocabulary should be appropriate for language learners
- Provide accurate translations
- NEVER include grammar terminology (like "sujet", "verbe", "objet") as vocabulary words
- NEVER use placeholders like "...", "[name]", or similar in phrases
- Phrases should be complete, real-life examples
- ${countInstruction}

Format your response in JSON format with the following structure:
- words: Array of objects, each containing:
${wordFormatInstruction}
  - translationText: the translation in ${knownLanguageText}
  - wordClass: the part of speech ("verb", "noun", "adjective", "adverb", or "other")
- phrases: Array of objects, each containing:
  - studyLanguageText: the phrase/sentence in ${studyLanguageText}
  - translationText: the translation in ${knownLanguageText}
  - wordClass: optionally "verb" if the phrase is primarily demonstrating a verb usage`;
};

// Helper function to create vocabulary parser
const createVocabularyParser = () => {
    return StructuredOutputParser.fromZodSchema(
        z.object({
            words: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
                wordClass: z.enum(["verb", "noun", "adjective", "adverb", "other"]).optional(),
            })).optional(),
            phrases: z.array(z.object({
                studyLanguageText: z.string(),
                translationText: z.string(),
                wordClass: z.enum(["verb", "noun", "adjective", "adverb", "other"]).optional(),
            })).optional(),
        })
    );
};

// Helper function to create and invoke the vocabulary generation chain
const invokeVocabularyChain = async (prompt, uploadContext, studyLanguageText, knownLanguageText, includeArticle = false, vocabularyCount = null) => {
    const systemTemplate = createSystemTemplate(studyLanguageText, knownLanguageText, includeArticle, vocabularyCount);
    const parser = createVocabularyParser();

    const promptTemplate = ChatPromptTemplate.fromMessages([
        ["system", systemTemplate],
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

    const start = new Date();
    const response = await chain.invoke({
        prompt: prompt || "Generate general vocabulary for beginners",
        uploadContext: uploadContext,
    });
    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);

    console.log(`Vocabulary generated in ${seconds} seconds`);
    console.log("Generated vocabulary items:", response.words?.length || 0, "words,", response.phrases?.length || 0, "phrases");

    return response;
};

// Helper function to process vocabulary items (words or phrases)
const processVocabularyItems = async (items, itemType, studyLanguage, knownLanguage, generateAudio = false) => {
    if (!items || items.length === 0) {
        return [];
    }

    const processedItems = [];

    for (const item of items) {
        const vocabItem = {
            studyLanguageText: item.studyLanguageText,
            translationText: item.translationText,
            category: "mandatory",
            itemType: itemType,
            wordClass: item.wordClass || "other",
        };

        if (generateAudio) {
            try {
                const studyAudio = await synthesizeAndStoreAudio(studyLanguage, item.studyLanguageText);
                const translationAudio = await synthesizeAndStoreAudio(knownLanguage, item.translationText);
                
                vocabItem.studyLanguageAudio = studyAudio;
                vocabItem.translationAudio = translationAudio;
            } catch (error) {
                console.error(`Failed to generate audio for ${itemType}: ${item.studyLanguageText}`, error);
                // Item is added without audio
            }
        }

        processedItems.push(vocabItem);
    }

    return processedItems;
};

// Helper function to generate vocabulary text only (no audio) - for preview
const generateVocabTextOnlyFromPrompt = async (prompt, uploads, studyLanguage, knownLanguage, vocabularyCount = null) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);
    const uploadContext = buildUploadContext(uploads);

    // Generate vocabulary using the shared chain
    const response = await invokeVocabularyChain(prompt, uploadContext, studyLanguageText, knownLanguageText, false, vocabularyCount);

    // Process vocabulary items without audio
    const words = await processVocabularyItems(response.words, "word", studyLanguage, knownLanguage, false);
    // const phrases = await processVocabularyItems(response.phrases, "sentence", studyLanguage, knownLanguage, false);
    
    // const vocabularyItems = [...words, ...phrases];
    const vocabularyItems = words;

    console.log(`Total vocabulary items created (text only): ${vocabularyItems.length}`);
    return vocabularyItems;
};

// Helper function to generate vocabulary from prompt and uploads (with audio)
const generateVocabListFromPromptAndUploads = async (prompt, uploads, studyLanguage, knownLanguage) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);
    const uploadContext = buildUploadContext(uploads);

    // Generate vocabulary using the shared chain (with article instruction)
    const response = await invokeVocabularyChain(prompt, uploadContext, studyLanguageText, knownLanguageText, true);

    // Process vocabulary items with audio
    const words = await processVocabularyItems(response.words, "word", studyLanguage, knownLanguage, true);
    const phrases = await processVocabularyItems(response.phrases, "sentence", studyLanguage, knownLanguage, true);
    
    const vocabularyItems = [...words, ...phrases];

    console.log(`Total vocabulary items created: ${vocabularyItems.length}`);
    return vocabularyItems;
};

// Helper function to add audio to vocabulary items
const addAudioToVocabularyItems = async (vocabularyItems, studyLanguage, knownLanguage) => {
    console.log(`Generating audio for ${vocabularyItems.length} vocabulary items...`);
    const start = new Date();
    
    const itemsWithAudio = [];

    for (const item of vocabularyItems) {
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
    }

    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);
    console.log(`Audio generation completed in ${seconds} seconds`);
    return itemsWithAudio;
};

// Helper function to generate verb conjugations
const generateExampleSentences = async (vocabItems, prompt, studyLanguage, knownLanguage) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);

    const examplePromises = vocabItems.map(async (vocabItem) => {
        const sentenceCount = vocabItem.count || 1; // Get the count, default to 1
        
        const parser = StructuredOutputParser.fromZodSchema(
            z.object({
                sentences: z.array(z.object({
                    studyLanguageText: z.string().describe(`The example sentence in ${studyLanguageText}`),
                    translationText: z.string().describe(`The translation in ${knownLanguageText}`),
                })),
            })
        );

        const userPromptSection = prompt 
            ? `\n\nUser's specific instructions: ${prompt}` 
            : "";

        const promptTemplate = ChatPromptTemplate.fromMessages([
            ["system", `You are an expert ${studyLanguageText} language teacher creating example sentences.

The vocabulary word/phrase to use: "${vocabItem.text}" (${vocabItem.translation})
${userPromptSection}

Generate exactly ${sentenceCount} practical example sentence${sentenceCount > 1 ? 's' : ''} that demonstrate${sentenceCount === 1 ? 's' : ''} the usage of "${vocabItem.text}" in real-life contexts.

IMPORTANT Guidelines:
- Create natural, realistic sentences that a learner might encounter or use
- Each sentence should clearly demonstrate the meaning and usage of "${vocabItem.text}"
- Keep sentences at an appropriate difficulty level for language learners
- Ensure proper grammar and natural phrasing
- Provide accurate ${knownLanguageText} translations
- Make the sentences diverse (different contexts, situations, or structures)
- NEVER use placeholders like "...", "[name]", or similar
- The sentences should be complete and ready to use
- Generate EXACTLY ${sentenceCount} sentence${sentenceCount > 1 ? 's' : ''}, no more, no less

Format your response in JSON with this structure:
- sentences: Array of exactly ${sentenceCount} object${sentenceCount > 1 ? 's' : ''}, each containing:
  - studyLanguageText: The complete example sentence in ${studyLanguageText}
  - translationText: The translation in ${knownLanguageText}`],
        ]);

        const chain = RunnableSequence.from([
            promptTemplate,
            jsonLlm,
            parser,
        ]);

        const response = await chain.invoke({});
        
        return {
            vocabItemId: vocabItem.id,
            vocabItem: vocabItem.text,
            sentences: response.sentences,
        };
    });

    const results = await Promise.all(examplePromises);
    console.log(`Generated example sentences for ${results.length} vocabulary items`);
    return results;
};

const generateVerbConjugations = async (verbs, tense, studyLanguage, knownLanguage) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);

    const conjugationPromises = verbs.map(async (verb) => {
        const parser = StructuredOutputParser.fromZodSchema(
            z.object({
                conjugations: z.array(z.object({
                    form: z.string().describe("The conjugation form (e.g., 'ich', 'du', 'er/sie/es', '1st person singular', etc.)"),
                    conjugatedText: z.string().describe(`The conjugated verb in ${studyLanguageText}`),
                    translation: z.string().describe(`The translation in ${knownLanguageText}`),
                })),
            })
        );

        const promptTemplate = ChatPromptTemplate.fromMessages([
            ["system", `You are an expert ${studyLanguageText} language teacher specializing in verb conjugations.

The user wants to learn the conjugation of the verb "${verb.text}" (${verb.translation}) in the tense: ${tense}.

Generate all the conjugation forms for this verb in ${tense}.

IMPORTANT Guidelines:
- Include all relevant person/number forms (I, you, he, she, it, we, you plural, they)
- NEVER write he/she/it speaks!!!
- Write out the different forms of the third person as separate items. Example: he speaks, she speaks, it speaks.NEVER write he/she/it speaks!!!
- Provide accurate conjugations for the specified tense
- Include the pronoun or subject form with each conjugation
- Provide accurate ${knownLanguageText} translations for each form
- The conjugatedText should include both the pronoun and the conjugated verb
- Use standard grammatical terminology appropriate for the language

Format your response in JSON with this structure:
- conjugations: Array of objects, each containing:
  - form: The grammatical person/number (e.g., "1st person singular", "2nd person plural")
  - conjugatedText: The full conjugated form with pronoun in ${studyLanguageText}
  - translation: The translation in ${knownLanguageText}`],
        ]);

        const chain = RunnableSequence.from([
            promptTemplate,
            jsonLlm,
            parser,
        ]);

        const response = await chain.invoke({});
        
        // Map conjugations to required format
        const conjugations = response.conjugations.map(conj => ({
            studyLanguageText: conj.conjugatedText,
            translationText: conj.translation,
            wordClass: "conjugated",
        }));

        return {
            baseVerbId: verb.id,
            baseVerb: verb.text,
            tense: tense,
            forms: conjugations,
        };
    });

    const results = await Promise.all(conjugationPromises);
    console.log(`Generated conjugations for ${results.length} verbs`);
    return results;
};

// Generate Table of Contents for a vocabulary learning book
const generateTableOfContents = async (studyLanguage, knownLanguage, prompt = null, topicCount = 10, subtopicCount = 4) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);

    console.log(`Generating table of contents for ${studyLanguageText} learning book with ${topicCount} topics and ${subtopicCount} subtopics each`);

    // Create the schema for TOC
    const tocParser = StructuredOutputParser.fromZodSchema(
        z.object({
            chapters: z.array(z.object({
                title: z.string().describe("The chapter title"),
                subchapters: z.array(z.string()).describe("List of subchapter titles"),
            })),
        })
    );

    // Build user prompt section
    const userPromptSection = prompt 
        ? `User's specific requirements:\n${prompt}\n\n` 
        : "";

    const systemPrompt = createTableOfContentsPrompt()[1]
        .replace(/\{studyLanguage\}/g, studyLanguageText)
        .replace(/\{knownLanguage\}/g, knownLanguageText)
        .replace(/\{userPrompt\}/g, userPromptSection)
        .replace(/\{topicCount\}/g, topicCount.toString())
        .replace(/\{subtopicCount\}/g, subtopicCount.toString());

    // Debug logging to check for any unreplaced placeholders
    console.log("Final system prompt:", systemPrompt.substring(0, 300) + "...");
    if (systemPrompt.includes("{") || systemPrompt.includes("}")) {
        console.warn("WARNING: Prompt still contains unreplaced placeholders!");
    }

    const promptTemplate = ChatPromptTemplate.fromMessages([
        ["system", systemPrompt + "\\n\\n{format_instructions}"],
    ]);

    const chain = RunnableSequence.from([
        promptTemplate,
        jsonLlm,
        tocParser,
    ]);

    const start = new Date();
    const response = await chain.invoke({
        format_instructions: tocParser.getFormatInstructions(),
    });
    const end = new Date() - start;
    const seconds = Math.floor(end / 1000);

    console.log(`Table of contents generated in ${seconds} seconds`);
    console.log(`Generated ${response.chapters?.length || 0} chapters`);

    // Validate and fix the subtopic count if necessary
    if (response.chapters && Array.isArray(response.chapters)) {
        response.chapters.forEach((chapter, chapterIndex) => {
            if (chapter.subchapters && Array.isArray(chapter.subchapters)) {
                const currentSubchapterCount = chapter.subchapters.length;
                console.log(`Chapter ${chapterIndex + 1} has ${currentSubchapterCount} subchapters (expected: ${subtopicCount})`);
                
                if (currentSubchapterCount !== subtopicCount) {
                    console.warn(`WARNING: Chapter ${chapterIndex + 1} has ${currentSubchapterCount} subchapters but should have ${subtopicCount}`);
                    
                    // Fix the count by trimming or duplicating
                    if (currentSubchapterCount > subtopicCount) {
                        // Trim excess subchapters
                        chapter.subchapters = chapter.subchapters.slice(0, subtopicCount);
                        console.log(`Trimmed chapter ${chapterIndex + 1} to ${subtopicCount} subchapters`);
                    } else if (currentSubchapterCount < subtopicCount && currentSubchapterCount > 0) {
                        // Add generic subchapters to meet the count
                        const needed = subtopicCount - currentSubchapterCount;
                        for (let i = 0; i < needed; i++) {
                            chapter.subchapters.push(`${chapter.title} - Part ${currentSubchapterCount + i + 1}`);
                        }
                        console.log(`Added ${needed} subchapters to chapter ${chapterIndex + 1}`);
                    }
                }
            }
        });
    }

    return response;
};

// Helper function to generate vocabulary for a specific subtopic (for vocabulary book chapters)
const generateVocabularyForSubtopic = async (chapterTitle, subchapterTitle, studyLanguage, knownLanguage, additionalPrompt = null, vocabularyCount = 10) => {
    const studyLanguageText = getLanguageName(studyLanguage);
    const knownLanguageText = getLanguageName(knownLanguage);

    console.log(`Generating vocabulary for subtopic: "${chapterTitle} - ${subchapterTitle}"`);

    // Build the context-aware prompt
    const contextPrompt = `Generate vocabulary for the topic "${chapterTitle}", specifically for the subtopic "${subchapterTitle}".`;
    const userPromptSection = additionalPrompt ? `\n\nAdditional requirements from the user:\n${additionalPrompt}` : "";
    const fullPrompt = contextPrompt + userPromptSection;

    // Generate vocabulary using the existing chain
    const response = await invokeVocabularyChain(fullPrompt, "", studyLanguageText, knownLanguageText, false, vocabularyCount);

    // Process vocabulary items without audio
    const words = await processVocabularyItems(response.words, "word", studyLanguage, knownLanguage, false);
    const vocabularyItems = words;

    console.log(`Generated ${vocabularyItems.length} vocabulary items for "${subchapterTitle}"`);
    
    // Return structured data with topic/subtopic information
    return {
        chapterTitle,
        subchapterTitle,
        vocabulary: vocabularyItems,
    };
};

export default {
    generateVocabTextOnlyFromPrompt,
    generateVocabListFromPromptAndUploads,
    addAudioToVocabularyItems,
    generateVerbConjugations,
    generateExampleSentences,
    generateTableOfContents,
    generateVocabularyForSubtopic,
};
