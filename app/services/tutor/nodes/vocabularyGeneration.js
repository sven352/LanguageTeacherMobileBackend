import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import dbService from "../../dbService.js";
import databaseService from "../../databaseService.js";

const vocabularyGeneration = async (state, config) => {
    const db = new dbService();

    const languageMapper = {
        "de": "German",
        "fr": "French",
        "us": "English",
        "gb": "English",
        "es": "Spanish",
        "it": "Italian",
        "pt": "Portuguese",
    }
    
    const { selectedTopic } = state;
    const userId = config.configurable.userId ?? 1 // TODO get from config
    const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
    const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config

    // get the corpus for selected topic
    let userCorpusWithProgress = await databaseService.getUserCorpusWithProgress({
        userId: userId,
        studyLanguage: studyLanguage,
        topic_type: selectedTopic.topic_type,
        topic_id: selectedTopic.topic_id,
    })

    // format the corpus as a string
    let userCorpusWithProgressText = userCorpusWithProgress.map(entry => {
        const userProgress = entry.userProgress
        const userProgressText = userProgress===undefined || userProgress===null || userProgress.status === "not started" ?
        "   - status: not started" :
        `   - status: ${userProgress.status}
            - report: ${userProgress.report?? "N/A"}
            - number of attempts: ${userProgress.attempts_easy??0} (easy), ${userProgress.attempts_medium??0} (medium), ${userProgress.attempts_hard??0} (hard)
            - last practice: ${userProgress.daysSinceLastAttempt} days ago`
        return (
            `${entry.study_vocabulary} (${entry.ui_vocabulary}) (corpus_id: ${entry.corpus_id})
            ${userProgressText}`
        )
    }).join("\n")

    if (userCorpusWithProgressText === "") {
        userCorpusWithProgressText = "No vocabulary available in the corpus for the topics of the module. You will have to create all vocabulary from scratch."
    }
    console.log("userCorpusWithProgressText", userCorpusWithProgressText)



    const SYSTEM_TEMPLATE = `You are an expert personal language teacher. 
    Given a topic, you are responsible for suggesting the vocabulary (words and phrases) that the user should learn next for that topic.
    You analyze the students proficiency and progress profile to ensure an optimal learning experience and adapt the difficulty of the vocabulary to the user's current knowledge.
    
    Topic for which you are generating the vocabulary:
    {topic}

    Below you have the Vocabulary available in the user's collection for the given topic (you can reuse it or generate additional vocabulary). The user's progress is also shown for each vocabulary item:
    {userCorpusWithProgressText}

    The vocabulary you select/generate should complement each other, build on top of the user's current knowledge and be tailored to the user's needs.
    Your task is to suggest the exact vocabulary (words, conjugations and phrases).
    IMPORTANT: In total suggest 5 vocabulary items.

    The focus of the class is to learn the language in a practical, contextual and conversation oriented way. 
    Especially in the beginning (CEFR A0 and A1), the user should learn the most important vocabulary and grammar topics that are needed to communicate and have conversations in everyday situations, while slowly building up the complexity of the topics.
    When ever possible, the phrases, used to practice the vocabulary and grammer, should be useful and frequently used phrases that the user can use in everyday situations.

    IMPORTANT:
    - Under "words" there should NEVER be names of people or conjugated verbs (e.g. mange, suis etc.).
    - NEVER include grammar terminology such as "sujet", "verbe", "objet" etc. as these are not vocabulary words the user should learn!
    - Phrases should alsways be concrete and complete examples (they should NEVER include spaceholders like "...", "[Name]" or similar).
    - Also NEVER use slashes "/"!!! Use separate entries instead.
    - All sentences should be real-life, useful sentences that the user can use in everyday situations (not like "I am a cat", more like "I am a student").

    Format your response in json format with the following keys:    
    - words (list[]; [word, translation][]): List of lists. All words that will be learned. Each list contains the word (in {studyLanguageText}) and its translation (in {identifierLanguageText}).
    - conjugations (list[]; [conjugation, translation][]): List of lists. All conjugations that will be learned. Each list contains the conjugation (in {studyLanguageText}) and its translation (in {identifierLanguageText}). Always include the pronouns (e.g. je parle)
    - phrases: (str[]): All phrases and sentences that will be learned (only {studyLanguageText}). Focus on everyday conversation and useful phrases that the user can use in real-life situations (travel, work, education, smalltalk, shopping, restaurant, transportation, accomodation etc.)
  `
  // TODO: add recent vocabulary or active vocabulary from user_corpus (not only from the topic)
  // TODO: determine size for the topic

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
        topic: (i) => i.topic,
        userCorpusWithProgressText: (i) => i.userCorpusWithProgressText,
        studyLanguageText: (i) => i.studyLanguageText,
        identifierLanguageText: (i) => i.identifierLanguageText,
      },
      promptTemplate,
      jsonLlm,    
        parser
    ])

    const topicText = "Topic: " + selectedTopic.topic_name + "\n" + selectedTopic.topic_description
    // set timer
    let start = new Date();
    console.log("start")
    const identifierLanguageText = languageMapper[studyLanguage === "de" ? "us" : "de"]
    const studyLanguageText = languageMapper[studyLanguage]
    console.log("identifier language", identifierLanguageText)
    const response = await chain.invoke({
        topic: topicText,
        userCorpusWithProgressText,
        studyLanguageText: studyLanguageText,
        identifierLanguageText: identifierLanguageText,
    },
    )

    // prompt as String
    const prompt_as_string = await promptTemplate.format({
        topic:topicText,
        userCorpusWithProgressText: userCorpusWithProgressText,
        studyLanguageText: studyLanguageText,
        identifierLanguageText: identifierLanguageText,
    }
    )
    // stop timer
    let end = new Date() - start;
    let seconds = Math.floor(end / 1000);
    console.log("############ vocabulary generation ############")
    console.log("vocabulary generated in", seconds)
    console.log(JSON.stringify(response, null, 2))


    // update topics in state
    return  { vocabulary: response }
  }

  export default vocabularyGeneration;

// Code below was used for module generation
//   const vocabularyGeneration = async (state, config) => {
//     const db = new dbService();

//     const languageMapper = {
//         "de": "German",
//         "fr": "French",
//         "en": "English",
//         "es": "Spanish",
//         "it": "Italian",
//         "pt": "Portuguese",
//     }
    
//     const { module } = state;
//     const userId = config.configurable.userId ?? 1 // TODO get from config
//     const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
//     const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
//     const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
//     const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config

//     // get the corpus for all topics covered in the module
//     const topics = module.topics
//     const grammar_topic_ids = topics.filter(topic => topic.topic_type === "grammar").map(topic => topic.topic_id)
//     const vocabulary_topic_ids = topics.filter(topic => topic.topic_type === "vocabulary").map(topic => topic.topic_id)
//     let corpusWithProgress = await databaseService.getCorpusWithProgress({
//         userId: userId,
//         studyLanguage: studyLanguage,
//         grammar_topic_ids: grammar_topic_ids,
//         vocabulary_topic_ids: vocabulary_topic_ids,
//     })

//     // format the corpus as a string
//     let corpusWithProgressText = corpusWithProgress.map(entry => {
//         const userProgress = entry.userProgress
//         const userProgressText = userProgress===undefined || userProgress===null || userProgress.status === "not started" ?
//         "   - status: not started" :
//         `   - status: ${userProgress.status}
//             - report: ${userProgress.report?? "N/A"}
//             - number of attempts: ${userProgress.attempts_easy??0} (easy), ${userProgress.attempts_medium??0} (medium), ${userProgress.attempts_hard??0} (hard)
//             - last practice: ${userProgress.daysSinceLastAttempt} days ago`
//         return (
//             `${entry.study_vocabulary} (${entry.ui_vocabulary}) (corpus_id: ${entry.corpus_id})
//             ${userProgressText}`
//         )
//     }).join("\n")

//     if (corpusWithProgressText === "") {
//         corpusWithProgressText = "No vocabulary available in the corpus for the topics of the module. You will have to create all vocabulary from scratch."
//     }
//     console.log("corpusWithProgressText", corpusWithProgressText)

//     // // format the corpus (list of vocabulary words and phrases) as a string
//     // let corpus_vocabulary = "";
//     // for (const entry of corpus) {
//     //     const translation = entry.translations.find(translation => translation.ui_language === languageMapper[uiLanguage])
//     //     corpus_vocabulary += `${entry.study_vocabulary} (${entry.ui_vocabulary}) (corpus_id: ${entry.corpus_id})\n`;
//     // }
//     // console.log("corpus_vocabulary", corpus_vocabulary)

//     // // get the user's corpus and format it as a string
//     // const userCorpus = await db.getUserCorpusOverview(userId, studyLanguage);
//     // console.log("userCorpus", userCorpus)
//     // let userCorpusText = ""
//     // for (const entry of userCorpus) {
//     //     userCorpusText += `${entry.study_vocabulary} (status: ${entry.status}) (corpus_id: ${entry.corpus_id})\n`;
//     // }
//     // console.log("userCorpusText", userCorpusText)


//     const SYSTEM_TEMPLATE = `You are an expert personal language teacher. 
//     Given a learning module with predefined lessons, you are responsible for generating the vocabulary (words and phrases) for each lesson of the module.
//     You analyze the students proficiency and progress profile to ensure an optimal learning experience and adapt the difficulty of the vocabulary to the user's current knowledge.
    
//     Module for which you are generating the vocabulary:
//     {module}

//     Vocabulary available in the corpus for the topics of the module (you can reuse this vocabulary to build the vocabulary of the module). If available, the status of the user's progress is also shown:
//     {corpusWithProgressText}

//     The vocabulary of the module should complement each other, build on top of the user's current knowledge and be tailored to the user's needs.
//     Your task is to suggest the exact vocabulary (words and phrases) of each of the predefined lessons of th module. 
//     IMPORTANT: Do not make changes to the learning path itself (keep the lesson_name and lesson_description, and keep the order of the lessons). You are only responsible for creating the vocabulary of each lesson.

//     The focus of the class is to learn the language in a practical, contextual and conversation oriented way. 
//     Especially in the beginning (CEFR A0 and A1), the user should learn the most important vocabulary and grammar topics that are needed to communicate and have conversations in everyday situations, while slowly building up the complexity of the topics.
//     When ever possible, the phrases, used to practice the vocabulary and grammer of the module, should be useful and frequently used phrases that the user can use in everyday situations.

//     The vocabulary and grammar of the module should be as interconnected as possible. 
//     For eaxample, first learn the subject pronouns, then learn the verb etre and how to conjugate it, then learn some professions, and then how to use the verb etre to describe professions. 

//     If a topic is too big, you can also only introduce parts of it in the module.

//     IMPORTANT:
//     - Under "words" there should NEVER be names of people or conjugated verbs (e.g. mange, suis etc.).
//     - NEVER include grammar terminology such as "sujet", "verbe", "objet" etc. as these are not vocabulary words the user should learn!
//     - Phrases should alsways be concrete and complete examples (they should NEVER include spaceholders like "...", "[Name]" or similar).
//     - Also NEVER use slashes "/", use separate entries instead.
//     - All sentences should be real-life, useful sentences that the user can use in everyday situations (not like "I am a cat", more like "I am a student").

//     When possible, use the vocabulary already existing in the corpus and extend that vocabulary as needed to cover everything that is needed for the module.

//     {format_instructions}
//   `

// //   Vocabulary the user has already been exposed to (serves as a basis to evaluate the user's current knowledge):
// //     {userCorpusText}

// //     {corpusWithProgressText}
// //     Vocabulary available in the corpus for the topics of the module (you can reuse this vocabulary to build the vocabulary of the module):
// //     {corpus_vocabulary}
//   const formatInstructions = `
//      Format your response in json format with the following keys:    
//     - learning_path (dict[]): List of dictionaries containing the lessons of the module (adjust the order of the lessons, so that the contents build up on each other and make sense in the context of the module)
//     - learning_path[].lesson_name (str): The name of the lesson (adjust the name to be less theoretical and more practical and better reflect the contextual and practical learning focus)
//     - learning_path[].lesson_description (str): A short description of the lesson (adjust the description to be less theoretical and more practical and better reflect the contextual and practical learning focus)
//     - learning_path[].words (list[]; [word, translation][]): List of lists. All words that will be learned. Each list contains the word and its {identifierLanguage} translation.
//     - learning_path[].conjugations (list[]; [conjugation, translation][]): List of lists. All conjugations that will be learned. Each list contains the conjugation and its german translation. Always include the pronouns (e.g. je parle)
//     - learning_path[].phrases: (str[]): All phrases and sentences that will be learned. Focus on everyday conversation and useful phrases that the user can use in real-life situations (travel, work, education, smalltalk, shopping, restaurant, transportation, accomodation etc.)

//     - learning_path[].phrases (str[]): List of phrases/sentences that the user should learn in this lesson.  Make sure that the phrases covered here build up on the vocabulary used in this lesson and also complement and nicely fit into the vocabulary of the previous and next lessons. Useful, frequently used phrases/sentences are preferred and should support contextual learning.
   
//     `
//     // Use better distinguishable types of phrases. what goes to word and what to conjugation. Where does "la maison" go? what about "to eat"?
//     // for checking existence in corpus, pos of words is needed (is this sufficient? is topic also needed?)

//     // - learning_path[].reuse_vocabulary (dict[]): List of objects (omit if no vocabulary is reused from the main corpus)
//     // - learning_path[].reuse_vocabulary[].corpus_id (string): the id of the vocabulary word or phrase that you want to reuse from the main corpus
//     // - learning_path[].reuse_vocabulary[].text (string): the text of the vocabulary word or phrase that you want to reuse from the main corpus (use the exact text as it appears in the corpus)
//     // - learning_path[].words[].pos (str): The part of speech of the word. One of the following: "noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection", "article", "numeral".
//     // (str[]): All conjugations that the user should learn in this lesson. example entry: [["je parle", "I speak"], ["tu parles", "you speak"], ["il parle", "he speaks"], ["elle parle", "she speaks"], ["je mange", "I eat"], ["tu manges", "you eat"], ["il mange", "he eats"], ["elle mange", "she eats"]]
//     // - learning_path[].grammar_phrases (str[]): List of simple phrases/sentences that show the usage of the grammar topics. Needed in cases such as position of adjectives, prepositions, etc. or sentence, negative sentence and question structure but also to illustrate gender and number agreement and other word transformations.
//     // - learning_path[].useful_phrases (str[]): List of useful/essential phrases/sentences for everyday situations that fit into the lesson. Focus on everyday conversation and useful phrases that the user can use in real-life situations (travel, work, education, smalltalk, shopping, restaurant, transportation, accomodation etc.)
//     // - learning_path[].practice_phrases (str[]): Phrases/sentences used to practice the grammar and vocabulary topics covered in the lesson.
//     // - learning_path[].words[].word (str): The word that the user should learn in this lesson, this also includes invinitive verb forms ("to eat")
//     // - learning_path[].words[].t (str): german translation
//     // - learning_path[].conjugations (dict[]): List of conjugations that the user should learn in this lesson. This should contain all the conjugations that the user should learn with flashcards. Make sure that the conjugations covered here also support the phrases used in this lesson and also complement and nicely fit into the vocabulary of the previous and next lessons.
//     // - learning_path[].conjugations[].conj (str): The conjugation that the user should learn in this lesson. example entry: "il parle"
//     // - learning_path[].conjugations[].t (str): german translation    
//     const parser = StructuredOutputParser.fromZodSchema(
//         z.object({
//             learning_path: z.array(z.object({
//                 lesson_name: z.string(),
//                 lesson_description: z.string(),
//                 words: z.array(z.array(z.string())),
//                 conjugations: z.array(z.array(z.string())).optional(),
//                 phrases: z.array(z.string()).optional(),
//                 // reuse_vocabulary: z.array(z.object({
//                 //     corpus_id: z.string(),
//                 //     text: z.string(),
//                 // })).optional(),
//                 // words: z.array(z.object({
//                 //     word: z.string(),
//                 //     t: z.string(),
//                 //     // pos: z.enum(["noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection", "article", "numeral"]).optional(),
//                 // })),
//                 // conjugations: z.array(z.object({
//                 //     conj: z.string(),
//                 //     t: z.string(),
//                 // })).optional(),
//                 // phrases: z.array(z.string()).optional(),
//                 // grammar_phrases: z.array(z.string()).optional(),
//                 // useful_phrases: z.array(z.string()).optional(),
//                 // practice_phrases: z.array(z.string()).optional(),
//             })),
//         }))

//     const promptTemplate = ChatPromptTemplate.fromMessages([
//       ["system", SYSTEM_TEMPLATE], // system message
//     ])

//     const chain = RunnableSequence.from([
//       {
//         module: (i) => i.module,
//         // userCorpusText: (i) => i.userCorpusText,
//         // corpus_vocabulary: (i) => i.corpus_vocabulary,
//         corpusWithProgressText: (i) => i.corpusWithProgressText,
//         uiLanguage: (i) => i.uiLanguage,
//         studyLanguage: (i) => i.studyLanguage,
//         identifierLanguage: (i) => i.identifierLanguage,
//         format_instructions: (i) => i.formatInstructions,
//       },
//       promptTemplate,
//       jsonLlm,    
//         parser
//     ])

//     const moduleText = JSON.stringify(module.learning_path, null, 2)
//     console.log("moduleText", moduleText)
//     // set timer
//     let start = new Date();
//     console.log("start")
//     const response = await chain.invoke({
//         module: moduleText,
//         // userCorpusText,
//         // corpus_vocabulary,
//         corpusWithProgressText,
//         uiLanguage: languageMapper[uiLanguage],
//         studyLanguage: languageMapper[studyLanguage],
//         identifierLanguage: languageMapper[studyLanguage === "de" ? "en" : "de"],
//         formatInstructions
//     },
//     )
//     // stop timer
//     let end = new Date() - start;
//     let seconds = Math.floor(end / 1000);
//     console.log("############ vocabulary generation ############")
//     console.log("vocabulary generated in", seconds)
//     console.log(JSON.stringify(response, null, 2))


//     // update topics in state
//     return  { learning_path: response }
//   }

//   export default vocabularyGeneration;