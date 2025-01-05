import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import dbService from "../../dbService.js";

const vocabularyGeneration = async (state, config) => {
    const db = new dbService();

    const languageMapper = {
        "de": "German",
        "fr": "French",
        "en": "English",
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    }
    
    const { newTopic } = state;
    const userId = config.configurable.userId ?? 1 // TODO get from config
    const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
    const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config

    // const allLevels = [ 'A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2']
    const grammarTopicId = newTopic.topic_type === "grammar" ? newTopic.subtopic_id : null
    const vocabTopicId = newTopic.topic_type === "vocabulary" ? newTopic.subtopic_id : null
    console.log(uiLanguage, studyLanguage, grammarTopicId, vocabTopicId)

    // get the corpus for the current subtopic
    const corpus = await db.getTopicCorpus(uiLanguage, studyLanguage, grammarTopicId, vocabTopicId);
    let corpus_vocabulary = "";
    for (const entry of corpus) {
        corpus_vocabulary += `${entry.study_vocabulary} (${entry.ui_vocabulary})\n`;
    }
    if (corpus_vocabulary === "") {
        corpus_vocabulary = "No vocabulary available for the current subtopic. Generate the vocabulary."
    }
    console.log("corpus_vocabulary", corpus_vocabulary)

    // get the user's corpus
    const userCorpus = await db.getUserCorpusOverview(userId, studyLanguage);
    console.log("userCorpus", userCorpus)
    let userCorpusText = ""
    for (const entry of userCorpus) {
        userCorpusText += `${entry.study_vocabulary} (status: ${entry.status}) (corpus_id: ${entry.corpus_id})\n`;
    }
    console.log("userCorpusText", userCorpusText)

    // get the selected topic
    let topic = ""
    let subtopic_meta = []
    if (newTopic.topic_type === "grammar") {
        subtopic_meta = await db.getGrammarTopic(newTopic.subtopic_id)
        for (const entry of subtopic_meta) {
            topic += `Grammar Topic: ${entry.grammar_topic}, Subtopic: ${entry.grammar_subtopic} (CEFR Level: ${entry.cefr_level}; Sublevel: ${entry.cefr_sublevel})\n`
        }        
    } else {
        subtopic_meta = await db.getVocabularyTopic(newTopic.subtopic_id)
        for (const entry of subtopic_meta) {
            topic += `Vocabulary Topic: ${entry.vocab_topic}, Subtopic: ${entry.vocab_subtopic} (CEFR Level: ${entry.cefr_level}; Sublevel: ${entry.cefr_sublevel})\n`
        }        
    }
    console.log("topic", topic)


    const SYSTEM_TEMPLATE = `You are an AI language Tutor. You are responsible for creating the vocabulary for the current learning subtopic.
    The current subtopic is: {topic}

    The vocabulary should include:
    - the base form of the word (for simple translation exerecises)
    - Simple word transformations (conjugations, plural forms, feminine/masculine forms, etc.)
    - common phrases that fit to the subtopic content
    - And any other vocabulary that is relevant to the subtopic.
    - Do not include both plural and feminine forms of a word in one vocabulary item, use separate items for each form.
    - do not include interchangable words in one vocabulary item, use separate items for each word (e.g. "he" and "she" should be separate items)

    Generate a comprehensive list of vocabulary words and phrases for the subtopic.

    The vocabulary should be relevant to the subtopic and at the appropriate level of difficulty for the user based on the user's current vocabulary knowledge.
    Focus on most useful vocabulary words and phrases that are likely to be used in real-life situations.
    Essential vocabulary and survival phrases for the subtopic should be prioritized.
    The phrases should be appropriate for the user's level and should avoid using vocabulary that the user does not know yet.

    When generating the vocabulary, it is important that you also generate the translation of the vocabulary in the user's mother language ({uiLanguage})

    {format_instructions}
  `

//   If some of the vocabulary words and phrases are already available in the main corpus, you should reuse them.

//   Here is a list of vocabulary words and phrases from the main corpus already available that you can reuse to build the vocabulary for this subtopic:
//   {corpus_vocabulary}

    const formatInstructions =`
    Format your response in json format with the following key:
    - reused_vocabulary (integer[]): a list of the corpus_id of the vocabulary words or phrases you selected from the main corpus ([] if no vocabulary is reused).
    - generated (list of dictionaries): the vocabulary that is generated. A list of dictionaries with the following keys ([] if no vocabulary is generated):
        - vocabulary_en (string): the vocabulary word or phrase in English.
        - vocabulary_fr (string): the vocabulary word or phrase in French.
        - vocabulary_de (string): the vocabulary word or phrase in German.
        - vocabulary_es (string): the vocabulary word or phrase in Spanish.
        - vocabulary_it (string): the vocabulary word or phrase in Italian. 
        - is_sentence (boolean): true if the vocabulary is a sentence, false if it is a word.    
    `

    const parser = StructuredOutputParser.fromZodSchema(
        z.object({
            reused_vocabulary: z.array(z.number()),
            generated: z.array(z.object({
                vocabulary_en: z.string(),
                vocabulary_fr: z.string(),
                vocabulary_de: z.string(),
                vocabulary_es: z.string(),
                vocabulary_it: z.string(),
                is_sentence: z.boolean()
            })),
        }))

    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["system", SYSTEM_TEMPLATE], // system message
    ])

    const chain = RunnableSequence.from([
      {
        topic: (i) => i.topic,
        corpus_vocabulary: (i) => i.corpus_vocabulary,
        uiLanguage: (i) => i.uiLanguage,
        studyLanguage: (i) => i.studyLanguage,
        format_instructions: (i) => i.formatInstructions,
      },
      promptTemplate,
      jsonLlm,    
        parser
    ])

    const response = await chain.invoke({
        topic,
        corpus_vocabulary,
        uiLanguage: languageMapper[uiLanguage],
        studyLanguage: languageMapper[studyLanguage],
        formatInstructions
    },
    )
    console.log("############ vocabulary generation ############")
    console.log("vocabulary generation", response)
    // update topics in state
    return  { reused_vocabulary: response.reused_vocabulary, generated: response.generated }
  }

  export default vocabularyGeneration;
