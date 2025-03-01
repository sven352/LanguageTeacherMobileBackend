import topicUpload from "../../services/tutor/nodes/topicUpload.js";
import connectMongoDB, { disconnectMongoDB } from "../../db/mongodbConnection.js";
import { ObjectId } from "mongodb";
import UserCorpus from "../../models/UserCorpus.js";
import Corpus from "../../models/Corpus.js";
import Content from "../../models/Content.js";




const test = async () => {
  const selectedTopic = {
    "topic_type": "grammar",
    "topic_id": "678bfd4df4959cc0d1a036ae",
    "topic_name": "Basic Sentence Structure (SVO) - Simple “pronoun + verb” construction"
  }

  const vocabulary = {
    "words": [
      [
        "je",
        "Ich"
      ],
      // [
      //   "tu",
      //   "Du"
      // ],
      // [
      //   "manger",
      //   "essen"
      // ],
      // [
      //   "dormir",
      //   "schlafen"
      // ]
    ],
    "conjugations": [
      [
        "je mange",
        "Ich esse"
      ],
      // [
      //   "tu dors",
      //   "Du schläfst"
      // ],
    ],
    "phrases": [
      "Je mange une pomme.",
      // "Tu dors bien.",
    ]
  }



  await connectMongoDB();
  const result = await topicUpload(
    {selectedTopic: selectedTopic, vocabulary: vocabulary}, 
    {configurable: {uiLanguage: "de", studyLanguage: "fr", userId: new ObjectId("67c18da57d302b546db8be69")}});

  // // delete corpus, user_corpus and contents collection
  // await UserCorpus.deleteMany({});
  // await Corpus.deleteMany({});
  // await Content.deleteMany({});

  await disconnectMongoDB();
};

test();

// const module = {
//   "module_name": "Basic Conversations in French",
//   "module_description": "This module focuses on foundational grammar and vocabulary necessary for basic conversations in French, including greetings, introduction of oneself, and simple sentence structures.",
//   "module_grammar_section": "In this module, you will learn the basic sentence structure in French, which follows a Subject-Verb-Object (SVO) format. This structure is essential for constructing simple sentences. You will be introduced to subject pronouns such as 'je' (I), 'tu' (you), and 'il/elle' (he/she), along with the verbs 'être' (to be) and 'avoir' (to have) in their present tense singular forms. Additionally, you will explore forming simple questions using 'est-ce que' and other question words like 'qui' (who) and 'quoi' (what). Greetings will also be covered to help you start conversations naturally. Here are examples of what you will learn: \n1. 'Je suis étudiant.' (I am a student.)\n2. 'Est-ce que tu aimes le café?' (Do you like coffee?)\n3. 'Salut, comment ça va?' (Hi, how are you?)",
//   "topics": [
//     {
//       "topic_type": "grammar",
//       "topic_id": "678bfd4df4959cc0d1a036b0",
//       "topic_name": "Subject Pronouns (Singular) & Very Basic Conjugations - je, tu, il/elle"
//     },
//     {
//       "topic_type": "grammar",
//       "topic_id": "678bfd4df4959cc0d1a036b1",
//       "topic_name": "Subject Pronouns (Singular) & Very Basic Conjugations - Present tense of être, avoir"
//     },
//     {
//       "topic_type": "vocabulary",
//       "topic_id": "678bfd53f4959cc0d1a03732",
//       "topic_name": "Basic Greetings & Politeness - Bonjour, salut, au revoir, merci, s’il vous plaît"
//     },
//     {
//       "topic_type": "grammar",
//       "topic_id": "678bfd4df4959cc0d1a036b6",
//       "topic_name": "Basic Question Words - qui, quoi, où"
//     }
//   ],
//   "learning_path": [
//     {
//       "lesson_name": "Understanding Subject Pronouns",
//       "lesson_description": "Learn about the subject pronouns 'je', 'tu', 'il', and 'elle'. Understand their use in sentences and how they form the subject of a verb."
//     },
//     {
//       "lesson_name": "Present Tense of Basic Verbs",
//       "lesson_description": "Focus on the verbs 'être' and 'avoir' in the present tense. Practice conjugation and learn to form simple sentences using these verbs."
//     },
//     {
//       "lesson_name": "Basic Greetings",
//       "lesson_description": "Master essential greetings and polite expressions in French such as 'Bonjour' (Hello), 'Merci' (Thank you), and 'S’il vous plaît' (Please), to start conversations easily."
//     },
//     {
//       "lesson_name": "Asking Simple Questions",
//       "lesson_description": "Learn how to ask basic questions using words like 'qui' (who), 'quoi' (what), and how to structure a question using 'est-ce que'."
//     }
//   ]
// }
// const learning_path =
// {
//   "learning_path": [
//     {
//       "lesson_name": "Basic Greetings and Polite Expressions",
//       "lesson_description": "Learn essential greetings and polite phrases in French to start conversations and show good manners.",
//       "words": [
//         [
//           "Bonjour",
//           "Guten Tag"
//         ],
//         // [
//         //   "Merci",
//         //   "Danke"
//         // ],
//         // [
//         //   "S’il vous plaît",
//         //   "Bitte"
//         // ],
//         // [
//         //   "Au revoir",
//         //   "Auf Wiedersehen"
//         // ],
//         // [
//         //   "Bonsoir",
//         //   "Guten Abend"
//         // ],
//         // [
//         //   "Salut",
//         //   "Hallo"
//         // ]
//       ],
//       "conjugations": [],
//       "phrases": []
//       //   "Bonjour, comment ça va?",
//       //   "Merci beaucoup!",
//       //   "S’il vous plaît, pouvez-vous m'aider?",
//       //   "Au revoir, à bientôt!",
//       //   "Bonsoir, comment s'est passée votre journée?",
//       //   "Salut, ça fait longtemps!"
//       // ]
//     // },
//     // {
//     //   "lesson_name": "Understanding Subject Pronouns",
//     //   "lesson_description": "Discover how to refer to people using subject pronouns, which are essential for forming sentences.",
//     //   "words": [
//     //     [
//     //       "je",
//     //       "ich"
//     //     ],
//     //     [
//     //       "tu",
//     //       "du"
//     //     ],
//     //     [
//     //       "il",
//     //       "er"
//     //     ],
//     //     [
//     //       "elle",
//     //       "sie"
//     //     ],
//     //     [
//     //       "nous",
//     //       "wir"
//     //     ],
//     //     [
//     //       "vous",
//     //       "Sie"
//     //     ],
//     //     [
//     //       "ils",
//     //       "sie (plural)"
//     //     ],
//     //     [
//     //       "elles",
//     //       "sie (plural, weiblich)"
//     //     ]
//     //   ],
//     //   "conjugations": [],
//     //   "phrases": [
//     //     "Je suis étudiant.",
//     //     "Tu es mon ami.",
//     //     "Il est professeur.",
//     //     "Elle est infirmière.",
//     //     "Nous sommes heureux.",
//     //     "Vous êtes ma famille.",
//     //     "Ils sont en vacances.",
//     //     "Elles sont toujours aimables."
//     //   ]
//     // },
//     // {
//     //   "lesson_name": "Present Tense of Basic Verbs",
//     //   "lesson_description": "Learn how to use the important verbs 'être' and 'avoir' in the present tense to communicate effectively.",
//     //   "words": [
//     //     [
//     //       "être",
//     //       "sein"
//     //     ],
//     //     [
//     //       "avoir",
//     //       "haben"
//     //     ]
//     //   ],
//     //   "conjugations": [
//     //     [
//     //       "je suis",
//     //       "ich bin"
//     //     ],
//     //     [
//     //       "tu es",
//     //       "du bist"
//     //     ],
//     //     [
//     //       "il est",
//     //       "er ist"
//     //     ],
//     //     [
//     //       "elle est",
//     //       "sie ist"
//     //     ],
//     //     [
//     //       "nous sommes",
//     //       "wir sind"
//     //     ],
//     //     [
//     //       "vous êtes",
//     //       "Sie sind"
//     //     ],
//     //     [
//     //       "ils sont",
//     //       "sie sind (plural)"
//     //     ],
//     //     [
//     //       "elles sont",
//     //       "sie sind (plural, weiblich)"
//     //     ],
//     //     [
//     //       "j'ai",
//     //       "ich habe"
//     //     ],
//     //     [
//     //       "tu as",
//     //       "du hast"
//     //     ],
//     //     [
//     //       "il a",
//     //       "er hat"
//     //     ],
//     //     [
//     //       "elle a",
//     //       "sie hat"
//     //     ],
//     //     [
//     //       "nous avons",
//     //       "wir haben"
//     //     ],
//     //     [
//     //       "vous avez",
//     //       "Sie haben"
//     //     ],
//     //     [
//     //       "ils ont",
//     //       "sie haben (plural)"
//     //     ],
//     //     [
//     //       "elles ont",
//     //       "sie haben (plural, weiblich)"
//     //     ]
//     //   ],
//     //   "phrases": [
//     //     "Je suis un étudiant.",
//     //     "Tu as un livre.",
//     //     "Il est mon frère.",
//     //     "Elle a une voiture.",
//     //     "Nous sommes contents.",
//     //     "Vous êtes chez vous.",
//     //     "Ils ont un chien.",
//     //     "Elles ont une belle maison."
//     //   ]
//     // },
//     // {
//     //   "lesson_name": "Asking Simple Questions",
//     //   "lesson_description": "Learn how to form basic questions to engage in conversations and gather information.",
//     //   "words": [
//     //     [
//     //       "qui",
//     //       "wer"
//     //     ],
//     //     [
//     //       "quoi",
//     //       "was"
//     //     ],
//     //     [
//     //       "où",
//     //       "wo"
//     //     ],
//     //     [
//     //       "quand",
//     //       "wann"
//     //     ],
//     //     [
//     //       "comment",
//     //       "wie"
//     //     ],
//     //     [
//     //       "pourquoi",
//     //       "warum"
//     //     ]
//     //   ],
//     //   "conjugations": [],
//     //   "phrases": [
//     //     "Qui est là?",
//     //     "Quoi de neuf?",
//     //     "Où est la gare?",
//     //     "Quand commence le film?",
//     //     "Comment ça va aujourd'hui?",
//     //     "Pourquoi es-tu en retard?",
//     //     "Qui est ton ami?",
//     //     "Comment puis-je vous aider?"
//     //   ]
//     // }
//     }
//   ]
// }