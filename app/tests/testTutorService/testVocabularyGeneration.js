import vocabularyGeneration from "../../services/tutor/nodes/vocabularyGeneration.js";
import connectMongoDB, { disconnectMongoDB } from "../../db/mongodbConnection.js";
import { ObjectId } from "mongodb";


const test = async () => {
  await connectMongoDB();

  const selectedTopic = {
    "topic_type": "grammar",
    "topic_id": "678bfd4df4959cc0d1a036ae",
    "topic_name": "Basic Sentence Structure (SVO) - Simple “pronoun + verb” construction"
  }


  const result = await vocabularyGeneration({selectedTopic: selectedTopic}, {configurable: {uiLanguage: "de", studyLanguage: "fr", userId: new ObjectId("67c18da57d302b546db8be69")}});
  await disconnectMongoDB();
  process.exit(0);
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