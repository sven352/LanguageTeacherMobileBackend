import GrammarTopic from "../models/GrammarTopic.js";
import VocabularyTopic from "../models/VocabularyTopic.js";
import Content from "../models/Content.js";
import Corpus from "../models/Corpus.js";
import UserGrammarTopic from "../models/UserGrammarTopic.js";
import UserVocabularyTopic from "../models/UserVocabularyTopic.js";
import UserCorpus from "../models/UserCorpus.js";
import Module from "../models/Module.js";
import User from "../models/User.js";


import synthesizeAndStoreAudio from "./audioService.js";
import Classes from "../models/classRoomManagement/Classes.js";

import connectMongoDB, { disconnectMongoDB } from "../db/mongodbConnection.js";
import { ObjectId } from "mongodb";
import { get } from "http";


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

// Generic method to get topic by ID (works for both grammar and vocabulary)
const getTopicById = async (topic_id) => {
    // Try grammar first
    let topic = await GrammarTopic.findById(topic_id);
    if (topic) {
        return {
            _id: topic._id,
            topicName: topic.grammar_topic,
            subTopic: topic.grammar_subtopic,
            type: 'grammar',
            cefr_level: topic.cefr_level
        };
    }
    
    // If not found, try vocabulary
    topic = await VocabularyTopic.findById(topic_id);
    if (topic) {
        return {
            _id: topic._id,
            topicName: topic.vocabulary_topic,
            subTopic: topic.vocabulary_subtopic,
            type: 'vocabulary',
            cefr_level: topic.cefr_level
        };
    }
    
    return null;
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

    const results = await VocabularyTopic.aggregate(pipeline);
    return results;   
}

const createUserTopics = async (userId, studyLanguage, topic_id, topic_type) => {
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

  const initialMatch = { study_language };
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
              ...(corpus_id ? { corpus_id: new ObjectId(corpus_id) } : {}),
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

  const initialMatch = { study_language };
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
              ...(corpus_id ? { corpus_id: new ObjectId(corpus_id) } : {}),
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
      userCorpusMatch["grammar_topics.0"] = { $exists: true };
    } else if (contentType === "vocabulary") {
      userCorpusMatch["vocabulary_topics.0"] = { $exists: true };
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
    
    const result = await UserCorpus.aggregate(pipeline);
    return result;
};

const checkVocabularyInCorpus = async (study_language, vocabulary_item, context_translation) => {
    const contextTranslationLanguage = study_language === "de" ? "us" : "de";
    const query = { study_language: study_language, "content.text": vocabulary_item };
    if (context_translation) {
        query[`translations.${contextTranslationLanguage}.text`] = context_translation;
    }
    return await Corpus.findOne(query).lean();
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


const checkVocabularyInContents = async (study_language, vocabulary_item, context_translation) => {
    const query = { study_language: study_language, text: vocabulary_item}
    if (context_translation) {
        query.translation_context = context_translation
    }
    return await Content.findOne(query).lean();
}

const uploadContent = async (study_language, text, translationContext, audio_url, image_url = null) => {
    const newContent = new Content({
        study_language: study_language,
        text: text,
        translation_context: translationContext,
        audio_url: audio_url,
        image_url: image_url
    })
    return await newContent.save();
}

const createOrUpdateUserCorpusItem = async (userId, corpusItem, selectedTopic) => {
    const existingUserCorpusItem = await UserCorpus.findOne({ user_id: userId, corpus_id: corpusItem._id })
    if (existingUserCorpusItem) {
        if (selectedTopic.topic_type === "grammar") {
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

const deleteUserCorpusRows = async (userId, studyLanguage, corpusIds = []) => {
  if (!corpusIds.length) return;
  // Delete from UserCorpus collection
  await UserCorpus.deleteMany({
    user_id: new ObjectId(userId),
    study_language: studyLanguage,
    corpus_id: { $in: corpusIds.map((id) => new ObjectId(id)) },
  });
  // Delete from Corpus collection
  await Corpus.deleteMany({
    _id: { $in: corpusIds.map((id) => new ObjectId(id)) },
  });
};

const deleteSelectedUserItems = async ({
    userId,
    studyLanguage,
    contentType,
    cefr_levels = [],
    topics = [],
    corpus_ids = [],
}) => {
    const uid = new ObjectId(userId);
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
    const explicitTopicIds = topics.map((t) => t.topic_id);
    const topicIdsSet = new Set([...cefrTopicIds, ...explicitTopicIds]);
    const topicIds = [...topicIdsSet];
    await deleteUserTopicsByIds(uid, studyLanguage, topicIds, contentType);
    await deleteUserCorpusRows(uid, studyLanguage, corpus_ids);
};

const getCorpusIdsForTopic = async (userId, topicId, contentType) => {
    const collection = contentType === "grammar" ? "user_grammar_topics" : "user_vocabulary_topics";
    const query = {
        user_id: userId,
        [contentType === "grammar" ? "grammar_topic_id" : "vocabulary_topic_id"]: topicId,
    };
    const items = await (contentType === "grammar" ? UserGrammarTopic : UserVocabularyTopic).find(query).lean();
    // Assuming corpus IDs are linked via user_corpus, we need to fetch related UserCorpus items
    const corpusQuery = {
        user_id: userId,
        [contentType === "grammar" ? "grammar_topics.grammar_topic_id" : "vocabulary_topics.vocabulary_topic_id"]: topicId,
    };
    const userCorpusItems = await UserCorpus.find(corpusQuery).lean();
    return userCorpusItems.map(item => item.corpus_id.toString());
};

// Updated getTopicsForCefrLevel using Mongoose
const getTopicsForCefrLevel = async (userId, cefrLevel, contentType) => {
    const collection = contentType === "grammar" ? "grammar_topics" : "vocabulary_topics";
    const query = {
        cefr_level: cefrLevel,
    };
    return await (contentType === "grammar" ? GrammarTopic : VocabularyTopic).find(query).lean();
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


const updateCorpusItem = async (corpusId, updatedText, updatedTranslation) => {
  console.log(`updateCorpusItem: corpusId=${corpusId}, updatedText=${updatedText}, updatedTranslation=${updatedTranslation}`);
  const corpus = await Corpus.findById(corpusId);
  if (!corpus) {
    console.error(`Corpus item not found for corpusId=${corpusId}`);
    throw new Error("Corpus item not found");
  }

  const update = {
    $set: {
      "content.text": updatedText,
    },
  };

  let newAudioUrl;
  // Regenerate audio for updated study language text
  try {
    newAudioUrl = await synthesizeAndStoreAudio(corpus.study_language, updatedText);
    update.$set["content.audio_url"] = newAudioUrl;
    console.log(`Generated new audio for study language (${corpus.study_language}): ${newAudioUrl}`);
  } catch (error) {
    console.error(`Failed to generate audio for study language (${corpus.study_language}):`, error);
    throw new Error("Failed to generate audio for study language text");
  }

  let newTranslationAudioUrl;
  // Update translation if provided (assuming uiLanguage is "de" as per default)
  if (updatedTranslation) {
    const translationLanguage = "de"; // Hardcoded as per your codebase default
    try {
      let translationContent = await Content.findById(corpus.translations[translationLanguage]?.content_id);
      if (!translationContent) {
        console.log(`No existing translation content for ${translationLanguage}, creating new content item`);
        // Create new content item for translation
        newTranslationAudioUrl = await synthesizeAndStoreAudio(translationLanguage, updatedTranslation);
        translationContent = await Content.create({
          study_language: translationLanguage, // Set study_language to translationLanguage (e.g., "de")
          language: translationLanguage,
          text: updatedTranslation,
          audio_url: newTranslationAudioUrl,
        });
        console.log(`Created new content item for ${translationLanguage}: contentId=${translationContent._id}, text=${updatedTranslation}, audio_url=${newTranslationAudioUrl}`);
        update.$set[`translations.${translationLanguage}`] = {
          text: updatedTranslation,
          audio_url: newTranslationAudioUrl,
          content_id: translationContent._id,
        };
      } else {
        console.log(`Updating existing translation content for ${translationLanguage}: contentId=${translationContent._id}`);
        translationContent.text = updatedTranslation;
        newTranslationAudioUrl = await synthesizeAndStoreAudio(translationLanguage, updatedTranslation);
        translationContent.audio_url = newTranslationAudioUrl;
        translationContent.study_language = translationLanguage; // Ensure study_language is set
        await translationContent.save();
        console.log(`Updated content item for ${translationLanguage}: text=${updatedTranslation}, audio_url=${newTranslationAudioUrl}`);
        update.$set[`translations.${translationLanguage}.text`] = updatedTranslation;
        update.$set[`translations.${translationLanguage}.audio_url`] = newTranslationAudioUrl;
      }
    } catch (error) {
      console.error(`Failed to update translation for ${translationLanguage}:`, error);
      throw new Error(`Failed to update translation for ${translationLanguage}`);
    }
  }

  try {
    const updatedCorpus = await Corpus.findOneAndUpdate(
      { _id: new ObjectId(corpusId) },
      update,
      { new: true }
    ).lean();
    console.log(`Corpus item updated: corpusId=${corpusId}, updatedText=${updatedText}, updatedTranslation=${updatedTranslation}`);
    return {
      corpusId,
      updatedText,
      updatedTranslation,
      contentAudioUrl: newAudioUrl,
      translationAudioUrl: newTranslationAudioUrl,
    };
  } catch (error) {
    console.error(`Failed to update corpus item ${corpusId}:`, error);
    throw new Error("Failed to update corpus item in database");
  }
};




const addCorpusItem = async ({ topicId, studyText, translationText, studyLanguage, uiLanguage, userId, contentType, contextType }) => {
  // Create content item for study language
  const studyContentAudioUrl = await synthesizeAndStoreAudio(studyLanguage, studyText);
  const studyContent = await Content.create({
    study_language: studyLanguage,
    language: studyLanguage,
    text: studyText,
    audio_url: studyContentAudioUrl,
  });

  // Create content item for translation
  const translationContentAudioUrl = await synthesizeAndStoreAudio(uiLanguage, translationText);
  const translationContent = await Content.create({
    study_language: uiLanguage,
    language: uiLanguage,
    text: translationText,
    audio_url: translationContentAudioUrl,
  });

  // Create corpus item
  const corpusItem = new Corpus({
    study_language: studyLanguage,
    content: {
      content_id: studyContent._id,
      text: studyText,
      audio_url: studyContentAudioUrl,
    },
    translations: {
      [uiLanguage]: {
        content_id: translationContent._id,
        text: translationText,
        audio_url: translationContentAudioUrl,
      },
    },
    context: {
      type: contextType,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Link to topic and set topic_name
  const topicField = contentType === "grammar" ? "grammar_topics" : "vocabulary_topics";
  const topicKey = contentType === "grammar" ? "grammar_topic_id" : "vocabulary_topic_id";
  const topicModel = contentType === "grammar" ? GrammarTopic : VocabularyTopic;
  const topicNameField = contentType === "grammar" ? "grammar_topic" : "vocabulary_topic";

  const topic = await topicModel.findById(topicId).select(topicNameField);
  const topicName = topic ? topic[topicNameField] : "";

  corpusItem[topicField] = [{ [topicKey]: new ObjectId(topicId), topic_name: topicName }];

  await corpusItem.save();

  // Create user corpus link
  const userCorpus = new UserCorpus({
    user_id: userId,
    corpus_id: corpusItem._id,
    study_language: studyLanguage,
    status: "active",
    [topicField]: [{ [topicKey]: new ObjectId(topicId), topic_name: topicName }],
  });
  await userCorpus.save();

  console.log(`Created new corpus item: corpusId=${corpusItem._id}, studyText=${studyText}, translationText=${translationText}`);
  return corpusItem;
};


// class management
const loadClasses = async (userId, appMode) => {
    console.log("getClasses userId", userId)
    // if appmode is "teacher", get classes where userId is in teacherIds
    // if appmode is "student", get classes where userId is in studentIds
    let query = {};
    if (appMode === "teacher") {
        query = { teacherIds: userId };
    } else if (appMode === "student") {
        query = { studentIds: userId };
    }
    return await Classes.find(query);
}

const addClass = async (userId, title, subject) => {
    const invitationCode = Math.random().toString(36).substring(2, 19).toUpperCase();
    const newClass = new Classes({
        createdBy: userId,
        teacherIds: [userId],
        title: title,
        subject: subject,
        inviteCode: invitationCode
    })
    return await newClass.save();
}

const joinClass = async (userId, code) => {
    // check if class exists
    const classDetails = await Classes.findOne({ inviteCode: code });
    if (!classDetails) {
        throw new Error(`Class not found with code: ${code}`);
    }
    // check if user is already in the class
    if (classDetails.studentIds.includes(userId)) {
        throw new Error("User is already in the class");
    }
    classDetails.studentIds.push(userId);
    return await classDetails.save();
}   

const getStudents = async (classId) => {
    // get list of student id from class and then retrieve student details
    const classDetails = await Classes.findById(classId);
    console.log("classId", classId)
    console.log("classDetails", classDetails)
    if (!classDetails) return [];
    const studentIds = classDetails.studentIds; 
    const students = await User.find({ _id: { $in: studentIds } });
    console.log("students", students)
    console.log("studentIds")
    return students;
}

// Create a custom CEFR level
const createCustomCefrLevel = async (userId, cefrLevel, contentType, studyLanguage) => {
    try {
        // Validate input
        if (!cefrLevel || cefrLevel.trim() === '') {
            throw new Error('CEFR level name is required');
        }
        
        // Sanitize the CEFR level name (remove special characters, limit length)
        const sanitizedCefrLevel = cefrLevel.trim().substring(0, 50);
        
        // Check if CEFR level already exists for this user and content type
        const Model = contentType === 'grammar' ? GrammarTopic : VocabularyTopic;
        const existingCefr = await Model.findOne({
            cefr_level: sanitizedCefrLevel,
            study_language: studyLanguage
        });
        
        if (existingCefr) {
            throw new Error('CEFR level already exists');
        }
        
        // Create a placeholder topic for the new CEFR level
        const placeholderData = {
            study_language: studyLanguage,
            cefr_level: sanitizedCefrLevel,
            cefr_sublevel: sanitizedCefrLevel, // Use the same name for sublevel
        };
        
        if (contentType === 'grammar') {
            placeholderData.grammar_category = 'General';
            placeholderData.grammar_topic = 'New Topic';
            placeholderData.grammar_subtopic = 'New Subtopic';
        } else {
            placeholderData.vocabulary_topic = 'New Topic';
            placeholderData.vocabulary_subtopic = 'New Subtopic';
        }
        
        const newTopic = new Model(placeholderData);
        await newTopic.save();
        
        return {
            success: true,
            cefrLevel: sanitizedCefrLevel,
            message: 'Custom CEFR level created successfully'
        };
    } catch (error) {
        console.error('Error creating custom CEFR level:', error);
        throw error;
    }
};

const createCustomTopic = async (userId, topicName, cefrLevel, contentType, studyLanguage) => {
    try {
        // Validate input
        if (!topicName || topicName.trim() === '') {
            throw new Error('Topic name is required');
        }
        
        if (!cefrLevel || cefrLevel.trim() === '') {
            throw new Error('CEFR level is required');
        }
        
        // Sanitize the topic name
        const sanitizedTopicName = topicName.trim().substring(0, 100);
        
        // Check if topic already exists for this CEFR level and content type
        const Model = contentType === 'grammar' ? GrammarTopic : VocabularyTopic;
        const fieldName = contentType === 'grammar' ? 'grammar_topic' : 'vocabulary_topic';
        
        const existingTopic = await Model.findOne({
            [fieldName]: sanitizedTopicName,
            cefr_level: cefrLevel,
            study_language: studyLanguage
        });
        
        if (existingTopic) {
            throw new Error('Topic already exists for this CEFR level');
        }
        
        // Create a new topic
        const newTopicData = {
            study_language: studyLanguage,
            cefr_level: cefrLevel,
            cefr_sublevel: cefrLevel,
        };
        
        if (contentType === 'grammar') {
            newTopicData.grammar_category = 'General';
            newTopicData.grammar_topic = sanitizedTopicName;
            newTopicData.grammar_subtopic = 'New Subtopic';
        } else {
            newTopicData.vocabulary_topic = sanitizedTopicName;
            newTopicData.vocabulary_subtopic = 'New Subtopic';
        }
        
        const newTopic = new Model(newTopicData);
        await newTopic.save();
        
        return {
            success: true,
            topicName: sanitizedTopicName,
            message: 'Custom topic created successfully'
        };
    } catch (error) {
        console.error('Error creating custom topic:', error);
        throw error;
    }
};

const createCustomSubtopic = async (userId, subtopicName, cefrLevel, topicName, contentType, studyLanguage) => {
    try {
        // Validate input
        if (!subtopicName || subtopicName.trim() === '') {
            throw new Error('Subtopic name is required');
        }
        
        if (!cefrLevel || cefrLevel.trim() === '') {
            throw new Error('CEFR level is required');
        }
        
        if (!topicName || topicName.trim() === '') {
            throw new Error('Topic name is required');
        }
        
        // Sanitize the subtopic name
        const sanitizedSubtopicName = subtopicName.trim().substring(0, 100);
        
        // Check if subtopic already exists for this topic and CEFR level
        const Model = contentType === 'grammar' ? GrammarTopic : VocabularyTopic;
        const topicFieldName = contentType === 'grammar' ? 'grammar_topic' : 'vocabulary_topic';
        const subtopicFieldName = contentType === 'grammar' ? 'grammar_subtopic' : 'vocabulary_subtopic';
        
        const existingSubtopic = await Model.findOne({
            [topicFieldName]: topicName,
            [subtopicFieldName]: sanitizedSubtopicName,
            cefr_level: cefrLevel,
            study_language: studyLanguage
        });
        
        if (existingSubtopic) {
            throw new Error('Subtopic already exists for this topic');
        }
        
        // Create a new subtopic
        const newSubtopicData = {
            study_language: studyLanguage,
            cefr_level: cefrLevel,
            cefr_sublevel: cefrLevel,
        };
        
        if (contentType === 'grammar') {
            newSubtopicData.grammar_category = 'General';
            newSubtopicData.grammar_topic = topicName;
            newSubtopicData.grammar_subtopic = sanitizedSubtopicName;
        } else {
            newSubtopicData.vocabulary_topic = topicName;
            newSubtopicData.vocabulary_subtopic = sanitizedSubtopicName;
        }
        
        const newSubtopic = new Model(newSubtopicData);
        await newSubtopic.save();
        
        return {
            success: true,
            subtopicName: sanitizedSubtopicName,
            message: 'Custom subtopic created successfully'
        };
    } catch (error) {
        console.error('Error creating custom subtopic:', error);
        throw error;
    }
};

export default {  
    getGrammarTopics, 
    getGrammarTopicById,
    getVocabularyTopics,
    getVocabularyTopicById,
    getTopicById,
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
    checkVocabularyInCorpus,
    checkVocabularyInContents,
    uploadContent,
    createOrUpdateUserCorpusItem,
    createModule,
    createUserTopics, 
    getGrammarTopicsWithUserCorpus, 
    getVocabularyTopicsWithUserCorpus, 
    deleteSelectedUserItems,
    createCorpusItem,
    updateCorpusItem,
    addCorpusItem,
    getCorpusIdsForTopic,
    getTopicsForCefrLevel,
    loadClasses,
    addClass,
    joinClass,
    getStudents,
    createCustomCefrLevel,
    createCustomTopic,
    createCustomSubtopic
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
