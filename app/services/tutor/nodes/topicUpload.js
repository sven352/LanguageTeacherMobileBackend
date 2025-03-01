import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import { ObjectId } from "mongodb";


// import { Buffer } from "buffer";
// import SpeechService from "../../services/speechService.js";
// import { uploadAudioToBlob } from "../../services/audioService.js";
import synthesizeAndStoreAudio from "../../audioService.js";

import jsonLlm from "../model.js";
import databaseService from "../../databaseService.js";

const generateTranslation = async (studyLanguage, uiLanguage, vocabularyItem, identifierTranslation) => {
  // generate translation using llm
  const SYSTEM_TEMPLATE = `You are an expert translator.
  Translate the following vocabulary item into {uiLanguage}:
  {vocabularyItemText}

  Format your response in json format with the following keys:
  - translation (string): the translation of the vocabulary item in {uiLanguage}
  `

  const parser = StructuredOutputParser.fromZodSchema(
    z.object({
      translation: z.string(),
    }))
  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE], // system message
  ])

  const chain = RunnableSequence.from([
    {
      uiLanguage: (i) => i.uiLanguage,
      vocabularyItemText: (i) => i.vocabularyItemText,
    },
    promptTemplate,
    jsonLlm,    
    parser
  ])
    const accentCodeToLanguageText = {
      "de": "German",
      "fr": "French",
      "us": "English",
      "gb": "English",
      "es": "Spanish",
      "it": "Italian",
      "pt": "Portuguese",
    }

  const contextLanguage = studyLanguage === "de" ? "us" : "de"
  //{studyLanguage}: {vocabularyItem} ({contextLanguage}: {contextTranslation})
  let vocabularyItemText = `${accentCodeToLanguageText[studyLanguage]}: ${vocabularyItem}`
  if (identifierTranslation) {
    vocabularyItemText += ` (${accentCodeToLanguageText[contextLanguage]}: ${identifierTranslation})`
  }

  const response = await chain.invoke({
      uiLanguage: accentCodeToLanguageText[uiLanguage],
      vocabularyItemText: vocabularyItemText,
  },
  )

  return response.translation
}

const checkContents = async (studyLanguage, vocabularyItem, identifierTranslation) => {
  // check if vocabulary item is in contents
  const contentItem = await databaseService.checkVocabularyInContents(studyLanguage, vocabularyItem, identifierTranslation)
  if (contentItem) {
    console.log("contentItem found", contentItem.text, studyLanguage)
    return contentItem
  } else {
    // TODO heteronyms
    // generate audio (https://arxiv.org/pdf/2409.08554)
    // https://github.com/open-dict-data/ipa-dict
    // https://github.com/Kyubyong/pron_dictionaries
    const audio_url = await synthesizeAndStoreAudio(studyLanguage, vocabularyItem)
    // write to content collection
    const contentItem = await databaseService.uploadContent(studyLanguage, vocabularyItem, identifierTranslation, audio_url)
    console.log("contentItem created with audio", contentItem.text, studyLanguage)
    return contentItem
  }
}

const generateTranslationAndCheckContents = async (studyLanguage, uiLanguage, vocabularyItem, identifierTranslation, isSentence) => {
  if (isSentence) { // for sentences directly check contents (no identifier translation needed/available)
    const newTranslation = await generateTranslation(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation) // generate translation
    const contentItem = await checkContents(uiLanguage, newTranslation, identifierTranslation) // add to contents if not already there
    return contentItem
  }
  // words and conjugations
  const englishAccents = ["us", "gb"]
  let newTranslation
  if (uiLanguage === "de") { // if ui language is German, an english identifier translation must be used
    newTranslation = identifierTranslation
    identifierTranslation = englishAccents.includes(studyLanguage) ? vocabularyItem : await generateTranslation(studyLanguage, "us", vocabularyItem, identifierTranslation)
  } else if (studyLanguage === "de") { // if study language is german, the vocabularyItem itself can be used as identifier translation
    newTranslation = englishAccents.includes(uiLanguage) ? identifierTranslation : await generateTranslation(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
    identifierTranslation = vocabularyItem
  } else {
    newTranslation = await generateTranslation(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
  }      
  const contentItem = await checkContents(uiLanguage, newTranslation, identifierTranslation)
  return contentItem
}  


const checkCorpus = async (studyLanguage,  uiLanguage, vocabularyObj) => {
  // checks if vocabulary item is in corpus. If not, checks if it is in contents and adds it to corpus

  const isSentence = vocabularyObj.type === "sentence"
  let identifierTranslation = vocabularyObj.identifierTranslation // translation is used to uniquely identify the vocabulary item (avoid homonyms, heteronyms, etc.)
  let vocabularyItem = vocabularyObj.vocabularyItem

  // check if vocabulary item is in corpus
  let corpusItem = await databaseService.checkVocabularyInCorpus(studyLanguage, vocabularyItem, identifierTranslation)
  if (corpusItem) {
    console.log("corpusItem found", corpusItem.content.text, studyLanguage)
    // TODO check if topic is set for corpus item (not needed/feasable ?)
    // check if required translation is available
    const hasTranslation = corpusItem.translations[uiLanguage] !== undefined
    if (hasTranslation) {
      return corpusItem // --> corpus is up to date
    } else { // translation is missing
      // generate translation and check contents
    const contentItem = await generateTranslationAndCheckContents(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation, isSentence)
    corpusItem = await databaseService.addTranslationToCorpus(corpusItem, contentItem)
    return corpusItem
      // if study language is German, and ui language is English  
      //      --> use identifierTranslation as translation
      //      --> use vocabularyItem as identifier when looking for translation in contents

      // if study language is German, and ui language is Other
      //      --> translate vocabularyItem & identifierTranslation into Other 
      //      --> use vocabularyItem as identifier when looking for translation in contents

      // if study language is English, and ui language is German
      //      --> use identifierTranslation as translation
      //      --> use vocabularyItem as identifier when looking for translation in contents

      // if study language is English, and ui language is Other
      //      --> translate vocabularyItem & identifierTranslation into Other
      //      --> use identifierTranslation as identifier when looking for translation in contents

      // if study language is Other, and ui language is German
      //      --> translate identifierTranslation & vocabularyItem into English
      //      --> use identifierTranslation as translation
      //      --> use english translation as identifier when looking for translation in contents

      // if study language is Other, and ui language is English
      //      --> translate identifierTranslation & vocabularyItem into English
      //      --> use identifierTranslation as identifier when looking for translation in contents

      // if study language is Other, and ui language is Other
      //      --> translate identifierTranslation & vocabularyItem into Other
      //      --> use identifierTranslation as identifier when looking for translation in contents
    }
  } else { // vocabulary item is not in corpus
    // check if vocabulary item is in content
    const ContentsPromise = checkContents(studyLanguage, vocabularyItem, identifierTranslation)
    const contentsTranslationItem = await generateTranslationAndCheckContents(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation, isSentence)
    const contentItem = await ContentsPromise
    corpusItem = await databaseService.createCorpusItem(vocabularyItem, contentItem, contentsTranslationItem)
    console.log("corpusItem created", corpusItem.content.text, studyLanguage)
    return corpusItem
  }
}

const topicUpload = async (state, config) => {
   
    const { selectedTopic, vocabulary } = state;
    // mongodb id object
    const userId = config.configurable.userId ??  new ObjectId() // TODO get from config
    const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
    const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config

    // let allUiLanguages = ['de', 'fr', 'en', 'es', 'it', 'pt']
    // const translationLanguages = allUiLanguages.filter(language => language !== studyLanguage)
    // const languageMapper = {
    //   "de": "German",
    //   "fr": "French",
    //   "us": "English",
    //   "gb": "English",
    //   "es": "Spanish",
    //   "it": "Italian",
    //   "pt": "Portuguese",
    // }

    const vocabularyWords = vocabulary.words.map(word => {
      let wordArray = typeof word === 'string' ? [word, null] : word;
      if (wordArray.length === 1) {
        wordArray.push(null)
      }
      return {
        vocabularyItem: wordArray[0],
        identifierTranslation: wordArray[1] ?? null,
        type: "word"
      }
    }
    )
    const vocabularyConjugations = vocabulary.conjugations.map(conjugation => {
      let conjugationArray = typeof conjugation === 'string' ? [conjugation, null] : conjugation;
      if (conjugationArray.length === 1) {
        conjugationArray.push(null)
      }
      return {
        vocabularyItem: conjugationArray[0],
        identifierTranslation: conjugationArray[1] ?? null,
        type: "conjugation"
      }
    }
    )
    const vocabularyPhrases = vocabulary.phrases.map(phrase => {
      let phraseArray = typeof phrase === 'string' ? [phrase, null] : phrase;
      if (phraseArray.length === 1) {
        phraseArray.push(null)
      }
      return {
        vocabularyItem: phraseArray[0],
        identifierTranslation: phraseArray[1] ?? null,
        type: "sentence"
      }
    }
    )
    const vocabularyObjs = [...vocabularyWords, ...vocabularyConjugations, ...vocabularyPhrases]


    // Process each vocabulary item asynchronously using Promise.all
    const userCorpusItems = await Promise.all(
      vocabularyObjs.map(async (vocabularyObj) => {
        // check or process the corpus item.
        const corpusItem = await checkCorpus(studyLanguage, uiLanguage, vocabularyObj);

        // create or update the user corpus item
        const userCorpusItem = await databaseService.createOrUpdateUserCorpusItem(
          userId,
          corpusItem,
          selectedTopic,
        );
        
        return userCorpusItem;
      })
    );    

    // update user_grammar_topics or user_vocabulary_topics table
    const userTopic = await databaseService.createUserTopics(userId, studyLanguage, selectedTopic.topic_id, selectedTopic.topic_type)

    // update module with useer corpus items
    // const updatedModule = await databaseService.createModule(userId, studyLanguage, module, learning_path, userCorpusItems)
 }
  

export default topicUpload;

// Code below was used for module generation

// import { z } from "zod";
// import { ChatPromptTemplate } from "@langchain/core/prompts";
// import { RunnableSequence } from "@langchain/core/runnables";
// import { StructuredOutputParser } from "langchain/output_parsers";
// import { ObjectId } from "mongodb";


// // import { Buffer } from "buffer";
// // import SpeechService from "../../services/speechService.js";
// // import { uploadAudioToBlob } from "../../services/audioService.js";
// import synthesizeAndStoreAudio from "../../audioService.js";

// import jsonLlm from "../model.js";
// import databaseService from "../../databaseService.js";


// const generateTranslation = async (studyLanguage, uiLanguage, vocabularyItem, identifierTranslation) => {
//   // generate translation using llm
//   const SYSTEM_TEMPLATE = `You are an expert translator.
//   Translate the following vocabulary item into {uiLanguage}:
//   {studyLanguage}: {vocabularyItem} ({contextLanguage}: {contextTranslation})

//   {format_instructions}
//   `
//   let formatInstructions = `Format your response in json format with the following keys:
//   - translation (string): the translation of the vocabulary item in {uiLanguage}
//   `
//   const parser = StructuredOutputParser.fromZodSchema(
//     z.object({
//       translation: z.string(),
//     }))
//   const promptTemplate = ChatPromptTemplate.fromMessages([
//     ["system", SYSTEM_TEMPLATE], // system message
//   ])

//   const chain = RunnableSequence.from([
//     {
//       uiLanguage: (i) => i.uiLanguage,
//       studyLanguage: (i) => i.studyLanguage,
//       vocabularyItem: (i) => i.vocabularyItem,
//       contextLanguage: (i) => i.contextLanguage,
//       contextTranslation: (i) => i.contextTranslation,
//       format_instructions: (i) => i.formatInstructions,      
//     },
//     promptTemplate,
//     jsonLlm,    
//     parser
//   ])

//   const contextLanguage = studyLanguage === "de" ? "en" : "de"
//   const response = await chain.invoke({
//       uiLanguage: uiLanguage,
//       studyLanguage: studyLanguage,
//       vocabularyItem: vocabularyItem,
//       contextLanguage: contextLanguage,
//       contextTranslation: identifierTranslation,
//       formatInstructions
//   },
//   )

//   return response.translation
// }

// const checkContents = async (studyLanguage, vocabularyItem, identifierTranslation) => {
//   // check if vocabulary item is in contents
//   const contentItem = await databaseService.checkVocabularyInContents(studyLanguage, vocabularyItem, identifierTranslation)
//   if (contentItem) {
//     console.log("contentItem found", contentItem.text, studyLanguage)
//     return contentItem
//   } else {
//     // TODO heteronyms
//     // generate audio (https://arxiv.org/pdf/2409.08554)
//     // https://github.com/open-dict-data/ipa-dict
//     // https://github.com/Kyubyong/pron_dictionaries
//     const audio_url = await synthesizeAndStoreAudio(studyLanguage, vocabularyItem)
//     // write to content collection
//     const contentItem = await databaseService.uploadContent(studyLanguage, vocabularyItem, identifierTranslation, audio_url)
//     console.log("contentItem created with audio", contentItem.text, studyLanguage)
//     return contentItem
//   }
// }

// const generateTranslationAndCheckContents = async (studyLanguage, uiLanguage, vocabularyItem, identifierTranslation) => {
//   // sentences
//   if (identifierTranslation === null) { // for sentences directly check contents (no identifier translation needed/available)
//     const contentItem = await checkContents(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation) // will generate translation into ui language and add them to contents
//     return contentItem
//   }
//   // words and conjugations
//   let newTranslation
//   if (uiLanguage === "de") { // if ui language is German, an english identifier translation must be used
//     newTranslation = identifierTranslation
//     identifierTranslation = studyLanguage === "en" ? vocabularyItem : await generateTranslation(studyLanguage, "en", vocabularyItem, identifierTranslation)
//   } else if (studyLanguage === "de") { // if study language is german, the vocabularyItem itself can be used as identifier translation
//     newTranslation = uiLanguage === "en" ? identifierTranslation : await generateTranslation(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
//     identifierTranslation = vocabularyItem
//   } else {
//     newTranslation = await generateTranslation(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
//   }      
//   const contentItem = await checkContents(uiLanguage, newTranslation, identifierTranslation)
//   return contentItem
// }  


// const checkCorpus = async (studyLanguage,  uiLanguage, vocabularyItem, topic) => {
//   // checks if vocabulary item is in corpus. If not, checks if it is in contents and adds it to corpus

//   // check format of vocabularyItem (either [word, translation] or [sentence])
//   const isSentence = vocabularyItem.length === 1
//   let identifierTranslation = isSentence ? null : vocabularyItem[1] // translation is used to uniquely identify the vocabulary item (avoid homonyms, heteronyms, etc.)
//   vocabularyItem = vocabularyItem[0]

//   // check if vocabulary item is in corpus
//   let corpusItem = await databaseService.checkVocabularyInCorpus(studyLanguage, vocabularyItem, identifierTranslation)
//   if (corpusItem) {
//     console.log("corpusItem found", corpusItem.text, studyLanguage)
//     // TODO check if topic is set for corpus item (not needed/feasable ?)

//     // check if required translation is available
//     const hasTranslation = corpusItem.translations[uiLanguage] !== undefined
//     if (hasTranslation) {
//       return corpusItem // --> corpus is up to date
//     } else { // translation is missing
//       // generate translation and check contents
//     contentItem = await generateTranslationAndCheckContents(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
//     corpusItem = await databaseService.addTranslationToCorpus(corpusItem, contentItem)
//     return corpusItem
//       // if study language is German, and ui language is English  
//       //      --> use identifierTranslation as translation
//       //      --> use vocabularyItem as identifier when looking for translation in contents

//       // if study language is German, and ui language is Other
//       //      --> translate vocabularyItem & identifierTranslation into Other 
//       //      --> use vocabularyItem as identifier when looking for translation in contents

//       // if study language is English, and ui language is German
//       //      --> use identifierTranslation as translation
//       //      --> use vocabularyItem as identifier when looking for translation in contents

//       // if study language is English, and ui language is Other
//       //      --> translate vocabularyItem & identifierTranslation into Other
//       //      --> use identifierTranslation as identifier when looking for translation in contents

//       // if study language is Other, and ui language is German
//       //      --> translate identifierTranslation & vocabularyItem into English
//       //      --> use identifierTranslation as translation
//       //      --> use english translation as identifier when looking for translation in contents

//       // if study language is Other, and ui language is English
//       //      --> translate identifierTranslation & vocabularyItem into English
//       //      --> use identifierTranslation as identifier when looking for translation in contents

//       // if study language is Other, and ui language is Other
//       //      --> translate identifierTranslation & vocabularyItem into Other
//       //      --> use identifierTranslation as identifier when looking for translation in contents
//     }
//   } else { // vocabulary item is not in corpus
//     // check if vocabulary item is in content
//     const ContentsPromise = checkContents(studyLanguage, vocabularyItem, identifierTranslation)
//     const contentsTranslationItem = await generateTranslationAndCheckContents(studyLanguage, uiLanguage, vocabularyItem, identifierTranslation)
//     const contentsItem = await ContentsPromise
//     corpusItem = await databaseService.createCorpusItem(vocabularyItem, contentsItem, contentsTranslationItem)
//     console.log("corpusItem created", corpusItem.content.text, studyLanguage)
//     return corpusItem
//   }
// }

// const moduleUpload = async (state, config) => {
   
//     const { module } = state;
//     // mongodb id object
//     const userId = config.configurable.userId ??  new ObjectId() // TODO get from config
//     const uiLanguage = config.configurable.uiLanguage ?? 'de' // TODO get from config
//     const studyLanguage = config.configurable.studyLanguage ?? 'fr' // TODO get from config
//     const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
//     const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config

//     const learning_path = state.learning_path.learning_path
//     const topics = state.module.topics

//     let allUiLanguages = ['de', 'fr', 'en', 'es', 'it', 'pt']
//     const translationLanguages = allUiLanguages.filter(language => language !== studyLanguage)
//     const languageMapper = {
//       "de": "German",
//       "fr": "French",
//       "en": "English",
//       "es": "Spanish",
//       "it": "Italian",
//       "pt": "Portuguese",
//     }

//     // create prompt about lessons
//     let lessons = ""
//     for (const lesson of learning_path) {
//         let words = lesson.words.map(word => word[0])
//         if (words.length > 0) {
//             words = words.join("; ")
//         } else {
//             words = ""
//         }
//         let conjugations = lesson.conjugations.map(conjugation => conjugation[0])
//         if (conjugations.length > 0) {
//             conjugations = conjugations.join("; ")
//         } else {
//             conjugations = ""
//         }
//         let phrases = lesson.phrases
//         if (phrases.length > 0) {
//             phrases = phrases.join("; ")
//         } else {
//             phrases = ""
//         }
//         let words_and_phrases = [words, conjugations, phrases].filter(item => item !== "").join("; ")
//         lessons += `Lesson: ${lesson.lesson_name}
//         Description: ${lesson.lesson_description}
//         Vocabulary: ${words_and_phrases} \n
//         `
//     }

//   //  // create vocab list from learning_path --> list of lists (inner lists correspond to lessons)
//   //   let phraseList = learning_path.map(lesson => {
//   //     return [...lesson.phrases]
//   //   }).flat()
//   //   phraseList = phraseList.map(phrase => [phrase])
//   //   let wordList = learning_path.map(lesson => {
//   //     return [...lesson.words, ...lesson.conjugations]
//   //   }).flat()

//   //   console.log("lessons", lessons)
//   //   console.log("phraseList", phraseList)
//   //   console.log("wordList", wordList)

//   //   let vocabulary = [...phraseList, ...wordList]  

//     // // process the vocabulary element asynchrously (async.map)
//     // const userCorpusItems = await Promise.all(
//     //   vocabulary.map(async vocabularyItem => {
//     //     const corpusItem = await checkCorpus(studyLanguage, uiLanguage, vocabularyItem)
//     //     const userCorpusItem = await databaseService.createUserCorpusItem(userId, corpusItem)
//     //     console.log("userCorpusItem created", userCorpusItem._id, studyLanguage)
//     //     return userCorpusItem
//     //   })
//     // )

//     const vocabularyItems = learning_path.flatMap(lesson => {
//       const { lesson_name, lesson_description } = lesson;
    
//       // Map words, conjugations, and phrases to include lesson metadata
//       const words = lesson.words.map(word => ({
//         vocabularyItem: word,
//         lessonName: lesson_name,
//         lessonDescription: lesson_description
//       }));
//       const conjugations = lesson.conjugations.map(conjugation => ({
//         vocabularyItem: conjugation,
//         lessonName: lesson_name,
//         lessonDescription: lesson_description
//       }));
//       const phrases = lesson.phrases.map(phrase => ({
//         vocabularyItem: phrase,
//         lessonName: lesson_name,
//         lessonDescription: lesson_description
//       }));
    
//       return [...words, ...conjugations, ...phrases];
//     });

// // Process each vocabulary item asynchronously using Promise.all
// const userCorpusItems = await Promise.all(
//   vocabularyItems.map(async ({ vocabularyItem, lessonName, lessonDescription }) => {
//     // First, check or process the corpus item.
//     const corpusItem = await checkCorpus(studyLanguage, uiLanguage, vocabularyItem);

//     // Then, pass along the lesson metadata when creating the user corpus item.
//     // (Adjust the parameters for createUserCorpusItem as needed to accept the metadata.)
//     const userCorpusItem = await databaseService.createUserCorpusItem(
//       userId,
//       corpusItem,
//       lessonName,

//       { topic: lessonName, description: lessonDescription }
//     );
    
//     console.log("UserCorpusItem created", userCorpusItem._id, studyLanguage);
//     return userCorpusItem;
//   })
// );    


//     // update module with useer corpus items
//     const updatedModule = await databaseService.createModule(userId, studyLanguage, module, learning_path, userCorpusItems)
//  }
  

// export default moduleUpload;

  
