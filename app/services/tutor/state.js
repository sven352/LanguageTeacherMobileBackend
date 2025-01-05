import { Annotation, MessagesAnnotation } from "@langchain/langgraph";

const GraphAnnotation = Annotation.Root({
    completedTopics,
    newTopic,
    grammarTopics,
    vocabularyTopics,
    // ...MessagesAnnotation.spec, // messages
    // userInput, // string,
    // userInfo, //string>, // (firstname, lastname, supervisor, department)
    // companyName, // string
    // response, // string
    // options, // string[]
    // nextNode, // string
    // potentialAssignees, // string
    // assigneeId, // string
    // title, // string
    // summary, // string
    // category, // string
    // similarTickets, // string
    // searchResultsSummary, // []
    // embedding, // number[]
    // isAACChat, // boolean
  })
export default GraphAnnotation;