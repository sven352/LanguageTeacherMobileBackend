import { StateGraph, START, END } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph";
import GraphAnnotation from "./state.js";
// import topicSelection from "./nodes/topicSelection.js";
// import vocabularyGeneration from "./nodes/vocabularyGeneration.js";
// import topicUpload from "./nodes/topicUpload.js";

import dbService from "../dbService.js";


const retryPolicy = {maxAttempts: 5}

const createAgentGraph = async () => {

  // create graph
  let graph = new StateGraph(GraphAnnotation)
  // .addNode("topicSelection", topicSelection, {retryPolicy: retryPolicy})
  // .addNode("vocabularyGeneration", vocabularyGeneration, {retryPolicy: retryPolicy})
  // .addNode("topicUpload", topicUpload, {retryPolicy: retryPolicy})
  // // .addNode("sessionGeneration", sessionGeneration, {retryPolicy: retryPolicy})
  // .addEdge(START, "topicSelection")
  // .addEdge("topicSelection", "vocabularyGeneration")
  // .addEdge("vocabularyGeneration", "topicUpload")



//   .addEdge("vocaburyGeneration", END)
//   .addEdge("grammarGeneration", END)
// //   .addEdge("vocabularyGeneration", "sessionGeneration")
// //   .addEdge("grammarGeneration", "sessionGeneration")
// //   .addEdge("sessionGeneration", END)


  // // add contitional edges
  // // from topicSelection either to vocabularyGeneration or grammarGeneration
  // graph = graph.addConditionalEdges("topicSelection", async (state) => {
  //   console.log("conditional edge:", state.nextNode)
  //   if (state.nextNode === "grammar") {
  //     return "grammarGeneration"
  //   } else {
  //     return "vocabularyGeneration"
  //   }
  // },
  // {
  //   "vocabularyGeneration": "vocabularyGeneration",
  //   "grammarGeneration": "grammarGeneration"
  // })


  // persist state between graph runs
  const checkpointer = new MemorySaver()

  // compile graph
  const compiledGraph = graph.compile({checkpointer})

  return compiledGraph
}

export default createAgentGraph;


// class Tutor {
//     constructor() {
//         this.modules = [];
//     }
//     services = new dbService();

//     async selectNewTopics() {
//         try {
//             const grammarTopicsInProgress = await this.services.getUserGrammerTopics();
//             const vocaburyTopicsInProgress = await this.services.getUserVocabularyTopics();
//             const grammarTopics = await this.services.getGrammerTopics();
//             const vocabularyTopics = await this.services.getVocabularyTopics();

//             // If grammarTopicsInProgress is empty, select a new grammar topic
//             if (grammarTopicsInProgress.length === 0) {
//                 const newGrammarTopic = grammarTopics.find(topic => 
//                     !grammarTopicsInProgress.some(inProgress => inProgress.user_grammar_topic_id === topic.grammar_topic_id)
//                 );
//                 if (newGrammarTopic) {
//                     this.modules.push({
//                         type: "grammar",
//                         topic: newGrammarTopic
//                     });
//                 }
//             } else {
//                 this.modules.push(...grammarTopicsInProgress.map(topic => ({
//                     type: "grammar",
//                     topic
//                 })));
//             }

//             // If vocaburyTopicsInProgress is empty, select a new vocabulary topic
//             if (vocaburyTopicsInProgress.length === 0) {
//                 const newVocabTopic = vocabularyTopics.find(topic => 
//                     vocaburyTopicsInProgress.some(inProgress => 
//                         inProgress.user_vocab_topic_id != topic.vocab_topic_id || inProgress.status === 'not_started'
//                     )
//                 );
//                 if (newVocabTopic) {
//                     this.modules.push({
//                         type: "vocabulary",
//                         topic: newVocabTopic
//                     });
//                 }
//             } else {
//                 this.modules.push(...vocaburyTopicsInProgress
//                     .filter(topic => topic.status !== 'mastered')
//                     .map(topic => ({
//                         type: "vocabulary",
//                         topic
//                     })));
//             }

//             return this.modules;
//         } catch (error) {
//             console.error("Error selecting new topics:", error);
//             throw error;
//         }
//     }
// }

