import GrammarTopic from "../models/GrammarTopic.js";
import VocabularyTopic from "../models/VocabularyTopic.js";

import Content from "../models/Content.js";
import Corpus from "../models/Corpus.js";

import UserGrammarTopic from "../models/UserGrammarTopic.js";
import UserVocabularyTopic from "../models/UserVocabularyTopic.js";
import UserCorpus from "../models/UserCorpus.js";
import Module from "../models/Module.js";

import User from "../models/User.js";

import connectMongoDB, { disconnectMongoDB } from "../db/mongodbConnection.js";
import { ObjectId } from "mongodb";


// Grammar
const getGrammarTopics = async (study_language, grammar_category = null, grammar_topic = null, cefr_levels = []) => {
    let query = { study_language: study_language }
    if (grammar_category) {
        query.grammar_category = grammar_category
    }
    if (grammar_topic) {
        query.grammar_topic = grammar_topic
    }
    if (cefr_levels.length > 0) {
        query.cefr_level = { $in: cefr_levels }
    }
    console.log("query", query)
    return await GrammarTopic.find(query)
}

const getGrammarTopicById = async (grammar_topic_id) => {
    return await GrammarTopic.findById(grammar_topic_id)
}

// Vocabulary
const getVocabularyTopics = async (study_language, vocabulary_topic = null, vocabulary_subtopic = null, cefr_levels = []) => {
    let query = { study_language: study_language }
    if (vocabulary_topic) {
        query.vocabulary_topic = vocabulary_topic
    }
    if (vocabulary_subtopic) {
        query.vocabulary_subtopic = vocabulary_subtopic
    }
    if (cefr_levels.length > 0) {
        query.cefr_level = { $in: cefr_levels }
    }
    console.log("query", query)
    return await VocabularyTopic.find(query)
}

const getVocabularyTopicById = async (vocabulary_topic_id) => {
    return await VocabularyTopic.findById(vocabulary_topic_id)
}

// User Grammar
const getUserGrammarTopics = async (user_id, study_language, grammar_category = null, grammar_topic = null, cefr_levels = [], status = null) => {
    let query = { user_id: user_id, study_language: study_language }
    if (grammar_category) {
        query.grammar_category = grammar_category
    }
    if (grammar_topic) {
        query.grammar_topic = grammar_topic
    }
    if (cefr_levels.length > 0) {
        query.cefr_level = { $in: cefr_levels }
    }
    if (status) {
        query.status = status
    }
    console.log("query", query)
    return await UserGrammarTopic.find(query)
}

const getUserGrammarTopicById = async (user_grammar_topic_id) => {
    return await UserGrammarTopic.findById(user_grammar_topic_id)
}

const getUserGrammarTopicsByGrammarTopicId = async (user_id, study_language, grammar_topic_id, status = null) => {
    let query = { user_id: user_id, study_language: study_language, grammar_topic_id: grammar_topic_id }
    if (status) {
        query.status = status
    }
    console.log("query", query)
    return await UserGrammarTopic.find(query)
}

// User Vocabulary
const getUserVocabularyTopics = async (user_id, study_language, vocabulary_topic = null, vocabulary_subtopic = null, cefr_levels = [], status = null) => {
    let query = { user_id: user_id, study_language: study_language }
    if (vocabulary_topic) {
        query.vocabulary_topic = vocabulary_topic
    }
    if (vocabulary_subtopic) {
        query.vocabulary_subtopic = vocabulary_subtopic
    }
    if (cefr_levels.length > 0) {
        query.cefr_level = { $in: cefr_levels }
    }
    if (status) {
        query.status = status
    }
    console.log("query", query)
    return await UserVocabularyTopic.find(query).lean();
}

const getUserVocabularyTopicById = async (user_vocabulary_topic_id) => {
    return await UserVocabularyTopic.findById(user_vocabulary_topic_id).lean();
}

const getUserVocabularyTopicsByVocabularyTopicId = async (user_id, study_language, vocabulary_topic_id, status = null) => {
    let query = { user_id: user_id, study_language: study_language, vocabulary_topic_id: vocabulary_topic_id }
    if (status) {
        query.status = status
    }
    console.log("query", query)
    return await UserVocabularyTopic.find(query).lean();
}

const getGrammarTopicsWithProgress = async (
    user_id,
    study_language,
    cefr_sublevels = [],
    grammar_category = null,
    grammar_topic = null,
    status = null
) => {
    // prepare filters
    const grammarTopicMatch = {
        study_language: study_language,
        cefr_sublevel: { $in: cefr_sublevels },
    };
    if (grammar_category) grammarTopicMatch.grammar_category = grammar_category;
    if (grammar_topic) grammarTopicMatch.grammar_topic = grammar_topic;

    const userGrammarTopicMatch = {
        study_language: study_language,
        user_id: user_id,
    };
    if (status) userGrammarTopicMatch.status = status;

    // build aggregation pipeline
    const pipeline = [
        { $match: grammarTopicMatch },
        {
            $lookup: {
                from: "user_grammar_topics",
                let: { grammarTopicId: "$_id" },
                pipeline: [
                    {
                        $match: {
                            $expr: { $eq: ["$grammar_topic_id", "$$grammarTopicId"] },
                            ...userGrammarTopicMatch,
                        },
                    },
                ],
                as: "userGrammarData",
            },
        },
        {
            $unwind: {
                path: '$userGrammarData',
                preserveNullAndEmptyArrays: true,
            },
        },
    ];


    // run aggregation
    const results = await GrammarTopic.aggregate(pipeline);
    return results;

};





const getVocabularyTopicsWithProgress = async (
    user_id,
    study_language,
    cefr_sublevels = [],
    vocabulary_topic = null,
    vocabulary_subtopic = null,
    status = null
) => {
    // prepare filters
    const vocabularyTopicMatch = {
        study_language: study_language,
        cefr_sublevel: { $in: cefr_sublevels },
    };
    if (vocabulary_topic) vocabularyTopicMatch.vocabulary_topic = vocabulary_topic;
    if (vocabulary_subtopic) vocabularyTopicMatch.vocabulary_subtopic = vocabulary_subtopic;

    const userVocabularyTopicMatch = {
        study_language: study_language,
        user_id: user_id,
    };
    if (status) userVocabularyTopicMatch.status = status;

    // build aggregation pipeline
    const pipeline = [
        { $match: vocabularyTopicMatch },
        {
            $lookup: {
                from: "user_vocabulary_topics",
                let: { vocabularyTopicId: "$_id" },
                pipeline: [
                    {
                        $match: {
                            $expr: { $eq: ["$vocabulary_topic_id", "$$vocabularyTopicId"] },
                            ...userVocabularyTopicMatch,
                        },
                    },
                ],
                as: "userVocabularyData",
            },
        },
        {
            $unwind: {
                path: '$userVocabularyData',
                preserveNullAndEmptyArrays: true,
            },
        },        
    ];

    // run aggregation
    const results = await VocabularyTopic.aggregate(pipeline);
    return results;   
}


const createUserTopics = async (userId, studyLanguage, topic_id, topic_type) => {
    // create if not exist in user_grammar_topic or user_vocabulary_topic
    if (topic_type === "grammar") {
        const existingUserGrammarTopic = await UserGrammarTopic.findOne({ user_id: userId, grammar_topic_id: topic_id });
        if (!existingUserGrammarTopic) {
            const newGrammarTopic = new UserGrammarTopic({
                user_id: userId,
                grammar_topic_id: topic_id,
                study_language: studyLanguage,
                status: "active",
            });
            return await newGrammarTopic.save();
        }
    } else if (topic_type === "vocabulary") {
        const existingUserVocabularyTopic = await UserVocabularyTopic.findOne({ user_id: userId, vocabulary_topic_id: topic_id });
        if (!existingUserVocabularyTopic) {
            const newVocabularyTopic = new UserVocabularyTopic({
                user_id: userId,
                vocabulary_topic_id: topic_id,
                study_language: studyLanguage,
                status: "active",
            });
            return await newVocabularyTopic.save();
        }
    }
}

// const getCorpusWithProgress = async (user_id, study_language, grammar_topic_ids=[], vocabulary_topic_ids=[]) => {
//     const corpusMatch = {
//         study_language: study_language,
//     };
//     if (grammar_topic_ids.length > 0) corpusMatch["grammar_topics.grammar_topic_id"] = { $in: grammar_topic_ids };
//     if (vocabulary_topic_ids.length > 0) corpusMatch["vocabulary_topics.vocabulary_topic_id"] = { $in: vocabulary_topic_ids };

//     const userCorpusMatch = {
//         study_language: study_language,
//         user_id: user_id,
//     };

//     // build aggregation pipeline
//     const pipeline = [
//         { $match: corpusMatch },
//         {
//             $lookup: {
//                 from: "user_corpus",
//                 let: { corpusId: "$_id" },
//                 pipeline: [
//                     {
//                         $match: {
//                             $expr: { $eq: ["$corpus_id", "$$corpusId"] },
//                             ...userCorpusMatch,
//                         },
//                     },
//                 ],
//                 as: "userCorpusData",
//             },
//         },
//         {
//             $unwind: {
//                 path: '$userCorpusData',
//                 preserveNullAndEmptyArrays: true,
//             },
//         },
//     ];

//     // run aggregation
//     const results = await Content.aggregate(pipeline);
//     return results;
// }

const getGrammarTopicsWithUserCorpus = async (
  user_id,
  study_language,
  { cefr_level, grammar_topic_id, grammar_subtopic, corpus_id } = {}
) => {
  console.log("getGrammarTopicsWithUserCorpus", user_id, study_language, {
    cefr_level,
    grammar_topic_id,
    grammar_subtopic,
    corpus_id,
  });

  // Base match for study_language (always required)
  const initialMatch = { study_language };

  // Add optional filters to initial match
  if (cefr_level) initialMatch.cefr_level = cefr_level;
  if (grammar_topic_id) initialMatch._id = new ObjectId(grammar_topic_id);
  if (grammar_subtopic) initialMatch.grammar_subtopic = grammar_subtopic;

  const pipeline = [
    { $match: initialMatch },
    {
      $lookup: {
        from: "user_grammar_topics",
        let: { grammarTopicId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$grammar_topic_id", "$$grammarTopicId"] },
              user_id: new ObjectId(user_id),
              study_language,
            },
          },
        ],
        as: "userGrammarData",
      },
    },
    { $unwind: { path: "$userGrammarData", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "user_corpus",
        let: { grammarTopicId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $in: [
                  "$$grammarTopicId",
                  {
                    $map: {
                      input: "$grammar_topics",
                      as: "g",
                      in: "$$g.grammar_topic_id",
                    },
                  },
                ],
              },
              user_id: new ObjectId(user_id),
              study_language,
              ...(corpus_id ? { corpus_id: new ObjectId(corpus_id) } : {}), // Filter by corpus_id if provided
            },
          },
          {
            $lookup: {
              from: "corpus",
              localField: "corpus_id",
              foreignField: "_id",
              as: "corpusData",
            },
          },
          { $unwind: { path: "$corpusData", preserveNullAndEmptyArrays: true } },
        ],
        as: "userCorpusData",
      },
    },
    {
      $project: {
        _id: 1,
        study_language: 1,
        cefr_level: 1,
        cefr_sublevel: 1,
        grammar_topic: 1,
        grammar_subtopic: 1,
        userCorpusData: {
          $map: {
            input: "$userCorpusData",
            as: "uc",
            in: {
              corpus_id: "$$uc.corpus_id",
              topic_name: {
                $arrayElemAt: [
                  "$$uc.grammar_topics.topic_name",
                  {
                    $indexOfArray: [
                      "$$uc.grammar_topics.grammar_topic_id",
                      "$$uc._id",
                    ],
                  },
                ],
              },
              content: "$$uc.corpusData.content",
              translations: "$$uc.corpusData.translations",
            },
          },
        },
      },
    },
  ];

  const results = await GrammarTopic.aggregate(pipeline);
  // console.log("Grammar results:", JSON.stringify(results, null, 2));
  return results.map((item) => ({
    ...item,
    corpusData: item.userCorpusData.map((uc) => ({
      _id: uc.corpus_id,
      study_language,
      content: uc.content,
      translations: uc.translations,
      topic_name: uc.topic_name,
    })),
  }));
};

const getVocabularyTopicsWithUserCorpus = async (
  user_id,
  study_language,
  { cefr_level, vocabulary_topic_id, vocabulary_subtopic, corpus_id } = {}
) => {
  console.log("getVocabularyTopicsWithUserCorpus", user_id, study_language, {
    cefr_level,
    vocabulary_topic_id,
    vocabulary_subtopic,
    corpus_id,
  });

  // Base match for study_language (always required)
  const initialMatch = { study_language };

  // Add optional filters to initial match
  if (cefr_level) initialMatch.cefr_level = cefr_level;
  if (vocabulary_topic_id) initialMatch._id = new ObjectId(vocabulary_topic_id);
  if (vocabulary_subtopic) initialMatch.vocabulary_subtopic = vocabulary_subtopic;

  const pipeline = [
    { $match: initialMatch },
    {
      $lookup: {
        from: "user_vocabulary_topics",
        let: { vocabularyTopicId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$vocabulary_topic_id", "$$vocabularyTopicId"] },
              user_id: new ObjectId(user_id),
              study_language,
            },
          },
        ],
        as: "userVocabularyData",
      },
    },
    { $unwind: { path: "$userVocabularyData", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "user_corpus",
        let: { vocabularyTopicId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $in: [
                  "$$vocabularyTopicId",
                  {
                    $map: {
                      input: "$vocabulary_topics",
                      as: "v",
                      in: "$$v.vocabulary_topic_id",
                    },
                  },
                ],
              },
              user_id: new ObjectId(user_id),
              study_language,
              ...(corpus_id ? { corpus_id: new ObjectId(corpus_id) } : {}), // Filter by corpus_id if provided
            },
          },
          {
            $lookup: {
              from: "corpus",
              localField: "corpus_id",
              foreignField: "_id",
              as: "corpusData",
            },
          },
          { $unwind: { path: "$corpusData", preserveNullAndEmptyArrays: true } },
        ],
        as: "userCorpusData",
      },
    },
    {
      $project: {
        _id: 1,
        study_language: 1,
        cefr_level: 1,
        cefr_sublevel: 1,
        vocabulary_topic: 1,
        vocabulary_subtopic: 1,
        userCorpusData: {
          $map: {
            input: "$userCorpusData",
            as: "uc",
            in: {
              corpus_id: "$$uc.corpus_id",
              topic_name: {
                $arrayElemAt: [
                  "$$uc.vocabulary_topics.topic_name",
                  {
                    $indexOfArray: [
                      "$$uc.vocabulary_topics.vocabulary_topic_id",
                      "$$uc._id",
                    ],
                  },
                ],
              },
              content: "$$uc.corpusData.content",
              translations: "$$uc.corpusData.translations",
            },
          },
        },
      },
    },
  ];

  const results = await VocabularyTopic.aggregate(pipeline);
  // console.log("Vocabulary results:", JSON.stringify(results, null, 2));
  return results.map((item) => ({
    ...item,
    corpusData: item.userCorpusData.map((uc) => ({
      _id: uc.corpus_id,
      study_language,
      content: uc.content,
      translations: uc.translations,
      topic_name: uc.topic_name,
    })),
  }));
};

const getUserCorpusWithProgress = async (user_id, study_language, contentType) => {
    const userCorpusMatch = {
      study_language: study_language,
      user_id: user_id,
    };
  
    if (contentType === "grammar") {
      userCorpusMatch["grammar_topics.0"] = { $exists: true }; // Ensure grammar_topics array is not empty
    } else if (contentType === "vocabulary") {
      userCorpusMatch["vocabulary_topics.0"] = { $exists: true }; // Ensure vocabulary_topics array is not empty
    }
  
    const pipeline = [
        { $match: userCorpusMatch },
      
        {
          $lookup: {
            from: "corpus",
            localField: "corpus_id",
            foreignField: "_id",
            as: "corpusData",
          },
        },
        {
          $unwind: {
            path: "$corpusData",
            preserveNullAndEmptyArrays: true,
          },
        },
      
        ...(contentType === "grammar"
          ? [
              {
                $lookup: {
                  from: "grammar_topics",
                  let: { gTopics: "$grammar_topics" },
                  pipeline: [
                    {
                      $match: {
                        $expr: {
                          $in: [
                            "$_id",
                            {
                              $map: {
                                input: "$$gTopics",
                                as: "g",
                                in: "$$g.grammar_topic_id",
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                  as: "grammarTopicDocs",
                },
              },
            ]
          : []),
      
        ...(contentType === "vocabulary"
          ? [
              {
                $lookup: {
                  from: "vocabulary_topics",
                  let: { vTopics: "$vocabulary_topics" },
                  pipeline: [
                    {
                      $match: {
                        $expr: {
                          $in: [
                            "$_id",
                            {
                              $map: {
                                input: "$$vTopics",
                                as: "v",
                                in: "$$v.vocabulary_topic_id",
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                  as: "vocabularyTopicDocs",
                },
              },
            ]
          : []),
      ];
      
    // Execute pipeline and return results
    const result = await UserCorpus.aggregate(pipeline);
    return result;
  };

const checkVocabularyInCorpus = async (study_language, vocabulary_item, context_translation) => {
    const contextTranslationLanguage = study_language === "de" ? "us" : "de";
    const query = { study_language: study_language, "content.text": vocabulary_item };
    if (context_translation) {
        query[`translations.${contextTranslationLanguage}.text`] = context_translation;
    }
    const corpusItem = await Corpus.findOne(query).lean();
    return corpusItem
}

const addTranslationToCorpus = async (corpus_item, contentItem) => {
  const query = { _id: corpus_item._id };
  const update = {
    $set: {
      [`translations.${contentItem.study_language}`]: {
        content_id: contentItem._id,
        text: contentItem.text,
        audio_url: contentItem.audio_url,
        image_url: contentItem.image_url,
      },
    },
  };
  return await Corpus.findOneAndUpdate(query, update).lean();
};

const createCorpusItem = async (vocabulary_item, contentsItem, contentsTranslationItem, type) => {
  const newCorpusItem = new Corpus({
    study_language: contentsItem.study_language,
    content: {
      content_id: contentsItem._id,
      text: vocabulary_item,
      audio_url: contentsItem.audio_url,
      image_url: contentsItem.image_url,
    },
    translations: {
      [contentsTranslationItem.study_language]: {
        content_id: contentsTranslationItem._id,
        text: contentsTranslationItem.text,
        audio_url: contentsTranslationItem.audio_url,
        image_url: contentsTranslationItem.image_url,
      },
    },
    context: {
      type: type, // Set the type ("word", "conjugation", "sentence")
    },
  });
  return await newCorpusItem.save();
};

const checkVocabularyInContents = async (study_language, vocabulary_item, context_translation) => {
    const query = { study_language: study_language, text: vocabulary_item}
    if (context_translation) {
        query.translation_context = context_translation
    }
    return await Content.findOne(query).lean();
}

const uploadContent = async (study_language, text, translationContext, audio_url, image_url=null) => {
    const newContent = new Content({
        study_language: study_language,
        text: text,
        translation_context: translationContext,
        audio_url: audio_url,
        image_url: image_url
    })

    const result = await newContent.save();
    // result is the saved document:
    // {
    //     study_language: 'fr',
    //     text: 'Bonjour',
    //     audio_url: 'https://audio.url',
    //     image_url: 'https://image.url',
    //     createdAt: 2021-10-01T00:00:00.000Z,
    //     updatedAt: 2021-10-01T00:00:00.000Z,
    //     _id: 6165e1f0b0f2a6c3b9e0f6d0
    // }
    return result
}

const createOrUpdateUserCorpusItem = async (userId, corpusItem, selectedTopic) => {
    // if item exists, update it by appending the new topic
    const existingUserCorpusItem = await UserCorpus.findOne({ user_id: userId, corpus_id: corpusItem._id })
    if (existingUserCorpusItem) {
        if (selectedTopic.topic_type === "grammar") {
            // Check if the topic already exists
            const topicExists = existingUserCorpusItem.grammar_topics.some(
                topic => topic.grammar_topic_id.toString() === selectedTopic.topic_id
            );
            if (!topicExists) {
                existingUserCorpusItem.grammar_topics.push({ 
                    grammar_topic_id: selectedTopic.topic_id, 
                    topic_name: selectedTopic.topic_name 
                });
                console.log("User Corpus: new translation", corpusItem._id, corpusItem.study_language);
            } else { console.log("User Corpus: translation already exists", corpusItem._id, corpusItem.study_language); }
        } else if (selectedTopic.topic_type === "vocabulary") {
            // Check if the topic already exists
            const topicExists = existingUserCorpusItem.vocabulary_topics.some(
                topic => topic.vocabulary_topic_id.toString() === selectedTopic.topic_id
            );
        
            if (!topicExists) {
                existingUserCorpusItem.vocabulary_topics.push({ 
                    vocabulary_topic_id: selectedTopic.topic_id, 
                    topic_name: selectedTopic.topic_name 
                });
                console.log("User Corpus: new translation", corpusItem._id, corpusItem.study_language);
            } else { console.log("User Corpus: translation already exists", corpusItem._id, corpusItem.study_language); }
        }
        
        console.log("userCorpusItem updated", corpusItem._id, corpusItem.study_language);
        return await existingUserCorpusItem.save();
    } else {
        const userCorpusItem = {
            user_id: userId,
            corpus_id: corpusItem._id,
            study_language: corpusItem.study_language,
            status: "active",
          };
    
        if (selectedTopic.topic_type === "grammar") {
            userCorpusItem.grammar_topics = [{ grammar_topic_id: selectedTopic.topic_id, topic_name: selectedTopic.topic_name }];
        } else if (selectedTopic.topic_type === "vocabulary") {
            userCorpusItem.vocabulary_topics = [{ vocabulary_topic_id: selectedTopic.topic_id, topic_name: selectedTopic.topic_name }];
        }
    
        const newUserCorpusItem = new UserCorpus(userCorpusItem);
        console.log("userCorpusItem created", corpusItem._id, corpusItem.study_language);
        return await newUserCorpusItem.save();
    }
}

const createModule = async (userId, studyLanguage, module, learningPath, userCorpusItems) => {
    const grammar_topics = module.topics.filter(topic => topic.topic_type === "grammar")
    const vocabulary_topics = module.topics.filter(topic => topic.topic_type === "vocabulary")
    const moduleItem = {
        user_id: userId,
        study_language: studyLanguage,
        module_name: module.module_name,
        module_description: module.module_description,
        module_grammar_section: module.module_grammar_section,
        grammar_topics: grammar_topics.map(topic => { return { grammar_topic_id: topic.topic_id, topic_name: topic.topic_name } }),
        vocabulary_topics: vocabulary_topics.map(topic => { return { vocabulary_topic_id: topic.topic_id, topic_name: topic.topic_name } }),
        lesson_plan: learningPath.map(lesson => { return { lesson_name: lesson.lesson_name, lesson_description: lesson.lesson_description } }),
        vocabulary: userCorpusItems.map(item => item._id),
        status: "active",
    }
    const newModule = new Module(moduleItem);
    return await newModule.save();
}


const deleteUserTopicsByIds = async (userId, studyLanguage, topicIds = [], topic_type) => {
  if (!topicIds.length) return;

  if (topic_type === "grammar") {
    await UserGrammarTopic.deleteMany({
      user_id: new ObjectId(userId),
      study_language: studyLanguage,
      grammar_topic_id: { $in: topicIds.map((id) => new ObjectId(id)) },
    });

    // Pull references from UserCorpus. If grammar_topics becomes empty, optionally delete doc.
    await UserCorpus.updateMany(
      {
        user_id: new ObjectId(userId),
        study_language: studyLanguage,
        "grammar_topics.grammar_topic_id": { $in: topicIds.map((id) => new ObjectId(id)) },
      },
      {
        $pull: {
          grammar_topics: {
            grammar_topic_id: { $in: topicIds.map((id) => new ObjectId(id)) },
          },
        },
      }
    );

  } else if (topic_type === "vocabulary") {
    await UserVocabularyTopic.deleteMany({
      user_id: new ObjectId(userId),
      study_language: studyLanguage,
      vocabulary_topic_id: { $in: topicIds.map((id) => new ObjectId(id)) },
    });

    await UserCorpus.updateMany(
      {
        user_id: new ObjectId(userId),
        study_language: studyLanguage,
        "vocabulary_topics.vocabulary_topic_id": { $in: topicIds.map((id) => new ObjectId(id)) },
      },
      {
        $pull: {
          vocabulary_topics: {
            vocabulary_topic_id: { $in: topicIds.map((id) => new ObjectId(id)) },
          },
        },
      }
    );
  }

  // Clean up orphaned user_corpus docs (no grammar_topics & no vocabulary_topics)
  await UserCorpus.deleteMany({
    user_id: new ObjectId(userId),
    study_language: studyLanguage,
    $expr: {
      $and: [
        { $eq: [{ $size: { $ifNull: ["$grammar_topics", []] } }, 0] },
        { $eq: [{ $size: { $ifNull: ["$vocabulary_topics", []] } }, 0] },
      ],
    },
  });
};

/**
 * remove user corpus rows entirely (unlink user from corpora)
 */
const deleteUserCorpusRows = async (userId, studyLanguage, corpusIds = []) => {
  if (!corpusIds.length) return;

  await UserCorpus.deleteMany({
    user_id: new ObjectId(userId),
    study_language: studyLanguage,
    corpus_id: { $in: corpusIds.map((id) => new ObjectId(id)) },
  });
};

  /**
   * High-level deletion that understands CEFR levels and topics.
   * data: { userId, studyLanguage, contentType, cefr_levels, topics, corpus_ids }
   */
  const deleteSelectedUserItems = async ({
    userId,
    studyLanguage,
    contentType,
    cefr_levels = [],
    topics = [],
    corpus_ids = [],
  }) => {
    const uid = new ObjectId(userId);

    // Expand CEFR -> topic ids (according to contentType)
    let cefrTopicIds = [];
    if (cefr_levels.length) {
      if (contentType === "grammar") {
        const topicDocs = await GrammarTopic.find({
          study_language: studyLanguage,
          cefr_level: { $in: cefr_levels },
        }).select("_id");
        cefrTopicIds = topicDocs.map((d) => d._id.toString());
      } else {
        const topicDocs = await VocabularyTopic.find({
          study_language: studyLanguage,
          cefr_level: { $in: cefr_levels },
        }).select("_id");
        cefrTopicIds = topicDocs.map((d) => d._id.toString());
      }
    }

    // Collect explicit topic ids from payload
    const explicitTopicIds = topics.map((t) => t.topic_id);

    // Merge & dedupe
    const topicIdsSet = new Set([...cefrTopicIds, ...explicitTopicIds]);
    const topicIds = [...topicIdsSet];

    // Delete topic associations
    await deleteUserTopicsByIds(uid, studyLanguage, topicIds, contentType);

    // Delete corpus rows (user links)
    await deleteUserCorpusRows(uid, studyLanguage, corpus_ids);
  };

export default {
    getGrammarTopics,
    getGrammarTopicById,
    getVocabularyTopics,
    getVocabularyTopicById,
    getUserGrammarTopics,
    getUserGrammarTopicById,
    getUserGrammarTopicsByGrammarTopicId,
    getUserVocabularyTopics,
    getUserVocabularyTopicById,
    getUserVocabularyTopicsByVocabularyTopicId,
    getGrammarTopicsWithProgress,
    getVocabularyTopicsWithProgress,
    getUserCorpusWithProgress,
    addTranslationToCorpus,
    createCorpusItem,
    checkVocabularyInCorpus,
    checkVocabularyInContents,
    uploadContent,
    createOrUpdateUserCorpusItem,
    createModule,
    createUserTopics,
    getGrammarTopicsWithUserCorpus, 
    getVocabularyTopicsWithUserCorpus, 
    deleteSelectedUserItems
  };



// const test = async () => {
//     await connectMongoDB();
//     // const grammarTopics = await getGrammarTopics("fr", ["A0"])
//     // console.log(grammarTopics)

//     // const vocabularyTopics = await getVocabularyTopics("fr", ["A0"])
//     // console.log(vocabularyTopics)

//     // const userGrammarTopics = await getUserGrammarTopics(1, "fr", ["A0"],)
//     // console.log(userGrammarTopics)

//     // const userVocabularyTopics = await getUserVocabularyTopics(1, "fr", ["A0"])
//     // console.log(userVocabularyTopics)

//     // const availableGrammarTopics = await getGrammarTopicsWithProgress(1, "fr", ["A0"])
//     // console.log(availableGrammarTopics)

//     // const availableVocabularyTopics = await getVocabularyTopicsWithProgress(1, "fr", ["A0"])
//     // console.log(availableVocabularyTopics)

//     const availableCorpus = await getCorpusWithProgress(1, "fr", ["A0"])
//     console.log(availableCorpus)

//     await disconnectMongoDB();
//     process.exit(0) // exit the script
// }

// await test()
