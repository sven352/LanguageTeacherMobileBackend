import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import dbService from "../../dbService.js";

const grammarGeneration = async (state, config) => {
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

    // const allLevels = [ 'A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2']
    const grammarTopicId = newTopic.subtopic_id

    console.log(uiLanguage, studyLanguage, grammarTopicId)
    const corpus = await db.getTopicCorpus(uiLanguage, studyLanguage, grammarTopicId, null);
    let corpus_vocabulary = "";
    for (const entry of corpus) {
        corpus_vocabulary += `${entry.study_vocabulary} (${entry.ui_vocabulary}) (corpus_id: ${entry.corpus_id})\n`;
    }
    if (corpus_vocabulary === "") {
        corpus_vocabulary = "No vocabulary available for the current grammar subtopic. Generate the vocabulary."
    }
    console.log("corpus_vocabulary", corpus_vocabulary)

    let topic = ""
    let subtopic_meta = []

    subtopic_meta = await db.getGrammarTopic(newTopic.subtopic_id)
    for (const entry of subtopic_meta) {
        topic += `Grammar Topic: ${entry.grammar_topic}, Subtopic: ${entry.grammar_subtopic} (CEFR Level: ${entry.cefr_level}; Sublevel: ${entry.cefr_sublevel})\n`
    }        
    console.log("topic", topic)


    const SYSTEM_TEMPLATE = `You are an AI language Tutor. You are responsible for creating the vocabulary for the current grammar subtopic.

    Completed topics: {completed_topics}
    Topics in progress: {in_progress_topics}
    Not started topics: {not_started_topics}

    The current subtopic is: {current_topic}

    The vocabulary can include one or multiple of the following:
    - specific grammar words (such as pronouns, prepositions, conjunctions, etc.) (if applicable)
    - Simple word transformations (conjugations, plural forms, feminine/masculine forms, etc.) (if applicable)
    - example sentences that illustrate the use of the grammar rules (if applicable)
    - common phrases that use the grammar rules (if applicable)

    
    Generate a comprehensive vocabulary for the provided grammar subtopic.

    The vocabulary should be relevant to the subtopic and at the appropriate level of difficulty for the user based on the user's current vocabulary knowledge.
    Focus on most useful vocabulary words and phrases that are likely to be used in real-life situations and on words and phrases that illustrate the grammar rules of the subtopic.
    Subtopic specific essential vocabulary and survival phrases should be prioritized.
    The phrases should be appropriate for the user's level and should avoid using vocabulary that the user does not know yet.

    {format_instructions}
  `

//   If some of the vocabulary words and phrases are already available in the main corpus, you should reuse them.

//   Here is a list of vocabulary words and phrases from the main corpus already available that you can reuse to build the vocabulary for this subtopic:
//   {corpus_vocabulary}

    const formatInstructions =`
    Format your response in json format with the following key:
    - generated (list of dictionaries): the vocabulary that is generated. A list of dictionaries with the following keys ([] if no vocabulary is generated):
        - vocabulary_en (string): the vocabulary word or phrase in English.
        - vocabulary_fr (string): the vocabulary word or phrase in French.
        - vocabulary_de (string): the vocabulary word or phrase in German.
        - vocabulary_es (string): the vocabulary word or phrase in Spanish.
        - vocabulary_it (string): the vocabulary word or phrase in Italian. 
        - is_sentence (boolean): true if the vocabulary is a sentence, false if it is a word.    
        - grammar_tip (string): a tip or explanation of the grammar rule that the vocabulary illustrates
    - grammar_rules (string): A short text addressed to the user, that explains the grammar rules that will be covered in the subtopic.
    `

    const parser = StructuredOutputParser.fromZodSchema(
        z.object({
            generated: z.array(z.object({
                vocabulary_en: z.string(),
                vocabulary_fr: z.string(),
                vocabulary_de: z.string(),
                vocabulary_es: z.string(),
                vocabulary_it: z.string(),
                is_sentence: z.boolean()
            })),
            grammar_rules: z.string(),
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
    console.log("############ grammar generation ############")
    console.log("grammar generation", response)
    // update topics in state
    return  { generated: response.generated, grammar_rules: response.grammar_rules }
  }

  export default grammarGeneration;
