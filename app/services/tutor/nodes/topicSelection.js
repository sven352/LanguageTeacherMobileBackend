import { z } from "zod";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import dbService from "../../dbService.js";
import databaseService from "../../databaseService.js";
import { formatUserGrammarTopicsOverview, formatUserVocabularyTopicsOverview } from "../utils.js";


const topicSelection = async (state, config) => {
    const userId = config.configurable.userId ?? 1 // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config
    const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    
    const allLevels = [ 'A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2']
    const currentGrammarLevels = allLevels.slice(0, allLevels.indexOf(userGrammarLevel) + 2)

    let userGrammarOverview = await databaseService.getGrammarTopicsWithProgress(userId, studyLanguage, currentGrammarLevels);
    userGrammarOverview = await formatUserGrammarTopicsOverview(userGrammarOverview);

    const currentVocabularyLevels = allLevels.slice(0, allLevels.indexOf(userVocabularyLevel) + 2)
    let userVocabularyOverview = await databaseService.getVocabularyTopicsWithProgress(userId, studyLanguage, currentVocabularyLevels);
    userVocabularyOverview = await formatUserVocabularyTopicsOverview(userVocabularyOverview);

    console.log("userGrammarOverview", userGrammarOverview)
    console.log("userVocabularyOverview", userVocabularyOverview)

  const SYSTEM_TEMPLATE = `You are an expert language teacher. You are responsible for selecting the topic the user should learn next.
  You have access to the user's learning history and suggest the topic the user should learn next.

  The focus of the class is to learn the language in a practical and conversation oriented way. Contextual learning is key.
  Especially in the beginning (CEFR A0, A1, A2), the user should learn the most important vocabulary and grammar topics that are needed to communicate and have conversations in everyday situations, while slowly building up the complexity of the topics.

  Here is the list of available grammar topics and a short report if the user has finished or started learning them:
  {userGrammarOverview}

  Here is the list of available vocabulary topics and a short report if the user has finished or started learning them:
  {userVocabularyOverview}

  Format your response in json format with the following keys:
  - topic_type (str): The type of the topic (grammar or vocabulary)
  - topic_id (str): The id of the topic (mongodb object id)
  - topic_name (str): The name of the topic
  Only return JSON.
`
// - learning_path[].words (list[]; [word, translation][]): List of lists. All words that will be learned. Each list contains the word and its german translation.
//   - learning_path[].conjugations (list[]; [conjugation, translation][]): List of lists. All conjugations that will be learned. Each list contains the conjugation and its german translation. Always include the pronouns (e.g. je parle)
//   - learning_path[].phrases: (str[]): All phrases and sentences that will be learned. Focus on everyday conversation and useful phrases that the user can use in real-life situations (travel, work, education, smalltalk, shopping, restaurant, transportation, accomodation etc.)

    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["system", SYSTEM_TEMPLATE], // system message
    ])

    const parser = StructuredOutputParser.fromZodSchema(
      z.object({
        topic_type: z.enum(["grammar", "vocabulary"]),
        topic_id: z.string(),
        topic_name: z.string(),
        })
    )


    const chain = RunnableSequence.from([
      {
        userGrammarOverview: (i) => userGrammarOverview,
        userVocabularyOverview: (i) => userVocabularyOverview,
      },
      promptTemplate,
      jsonLlm,    
      parser,
    ])
    let start = new Date();
    const response = await chain.invoke([
        userGrammarOverview,
        userVocabularyOverview,
    ],
    )
    let end = new Date() - start;
    let seconds = Math.floor(end / 1000);
    console.log("############ topic selection ############")
    console.log("topic selected in", seconds)
    console.log(JSON.stringify(response, null, 2))
    
    // update topics in state
    return  { selectedTopic: response, userVocabularyOverview, userGrammarOverview }
  }

  export default topicSelection;

// Code below was used for module generation
//   const topicSelection = async (state, config) => {
//     const userId = config.configurable.userId ?? 1 // TODO get from config
//     const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
//     const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config
//     const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    
//     const allLevels = [ 'A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2']
//     const currentGrammarLevels = allLevels.slice(0, allLevels.indexOf(userGrammarLevel) + 2)

//     let userGrammarOverview = await databaseService.getGrammarTopicsWithProgress(userId, studyLanguage, currentGrammarLevels);
//     userGrammarOverview = await formatUserGrammarTopicsOverview(userGrammarOverview);

//     const currentVocabularyLevels = allLevels.slice(0, allLevels.indexOf(userVocabularyLevel) + 2)
//     let userVocabularyOverview = await databaseService.getVocabularyTopicsWithProgress(userId, studyLanguage, currentVocabularyLevels);
//     userVocabularyOverview = await formatUserVocabularyTopicsOverview(userVocabularyOverview);

//     console.log("userGrammarOverview", userGrammarOverview)
//     console.log("userVocabularyOverview", userVocabularyOverview)

//   const SYSTEM_TEMPLATE = `You are an expert language teacher. You are responsible for creating the learning path for the user. 
//   You have access to the user's learning history and suggest the contents of the next learning module.
  
//   A leanring module contains the grammar and vocabulary topics that the user should learn next. 
//   The contents of the module should complement each other, build on top of the user's current knowledge and be tailored to the user's needs.

//   Your task is to create the learning path for the next module and suggest the contents of the module.
//   A module should contain a mix of grammar and vocabulary. Depending on the complexity of the topics, the module should contain 2-4 topics.

//   The focus of the class is to learn the language in a practical and conversation oriented way. Contextual learning is key.
//   Especially in the beginning (CEFR A0, A1, A2), the user should learn the most important vocabulary and grammar topics that are needed to communicate and have conversations in everyday situations, while slowly building up the complexity of the topics.

//   The vocabulary and grammar of the module should be as interconnected as possible. 
//   For eaxample, first learn the subject pronouns, then learn the verb etre and how to conjugate it, then learn some professions, and then how to use the verb etre to describe professions. 

//   Here is the list of available grammar topics and a short report if the user has finished or started learning them:
//   {userGrammarOverview}

//   Here is the list of available vocabulary topics and a short report if the user has finished or started learning them:
//   {userVocabularyOverview}


//   If a topic is too big, you can also only introduce parts of it in the module.


//   Format your response in json format with the following keys:
//   - module_name (str): The name of the module
//   - module_description (str): A short description of the module
//   - module_grammar_section (str): A text systematically explaining the grammar topics and rules of the module. This is the text that the user will read at the beginning of the module, and lateron refer to when they need to revise the grammar topics. It should be a comprehensive, well structured text that covers all the grammar topics of the module. It should be easy to understand and should contain examples. This is like the grammar book of the module. 
//   - topics (dict[]): List of dictionaries containing the grammar and vocabulary content that the user should learn in the module
//   - topics[].topic_type (str): The type of the topic (grammar or vocabulary)
//   - topics[].topic_id (str): The id of the topic (mongodb object id)
//   - topics[].topic_name (str): The name of the topic
//   - learning_path (dict[]): Ordered list of dictionaries containing the lessons of the module
//   - learning_path[].lesson_name (str): The name of the lesson
//   - learning_path[].lesson_description (str): A detailed description of the lesson (what will be learned)

//   Only return JSON.
// `
// // - learning_path[].words (list[]; [word, translation][]): List of lists. All words that will be learned. Each list contains the word and its german translation.
// //   - learning_path[].conjugations (list[]; [conjugation, translation][]): List of lists. All conjugations that will be learned. Each list contains the conjugation and its german translation. Always include the pronouns (e.g. je parle)
// //   - learning_path[].phrases: (str[]): All phrases and sentences that will be learned. Focus on everyday conversation and useful phrases that the user can use in real-life situations (travel, work, education, smalltalk, shopping, restaurant, transportation, accomodation etc.)

//     const promptTemplate = ChatPromptTemplate.fromMessages([
//       ["system", SYSTEM_TEMPLATE], // system message
//     ])

//     const parser = StructuredOutputParser.fromZodSchema(
//       z.object({
//         module_name: z.string(),
//         module_description: z.string(),
//         module_grammar_section: z.string(),
//         topics: z.array(z.object({
//           topic_type: z.enum(["grammar", "vocabulary"]),
//           topic_id: z.string(),
//           topic_name: z.string(),
//         })),
//         learning_path: z.array(z.object({
//           lesson_name: z.string(),
//           lesson_description: z.string(),
//           // words: z.array(z.array(z.string())).optional(),
//           // conjugations: z.array(z.array(z.string())).optional(),
//           // phrases: z.array(z.string()).optional(),
//           // words: z.array(z.string()).optional(),
//           // conjugations: z.array(z.string()).optional(),
//           // grammar_phrases: z.array(z.string()).optional(),
//           // useful_phrases: z.array(z.string()).optional(),
//           // practice_phrases: z.array(z.string()).optional(),
//         })),
//       })
//     )


//     const chain = RunnableSequence.from([
//       {
//         userGrammarOverview: (i) => userGrammarOverview,
//         userVocabularyOverview: (i) => userVocabularyOverview,
//       },
//       promptTemplate,
//       jsonLlm,    
//       parser,
//     ])
//     let start = new Date();
//     const response = await chain.invoke([
//         userGrammarOverview,
//         userVocabularyOverview,
//     ],
//     )
//     let end = new Date() - start;
//     let seconds = Math.floor(end / 1000);
//     console.log("############ topic selection ############")
//     console.log("topic selected in", seconds)
//     console.log(JSON.stringify(response, null, 2))
    
//     // update topics in state
//     return  { module: response, userVocabularyOverview, userGrammarOverview }
//   }

//   export default topicSelection;