import { z } from "zod";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";

import jsonLlm from "../model.js";
import dbService from "../../dbService.js";
import { formatUserGrammarTopicsOverview, formatUserVocabularyTopicsOverview } from "../utils.js";

const topicSelection = async (state, config) => {
    const db = new dbService();

    const userId = config.configurable.userId ?? 1 // TODO get from config
    const userGrammarLevel = config.configurable.userGrammarLevel ?? 'A0' // TODO get from config
    const userVocabularyLevel = config.configurable.userVocabularyLevel ?? 'A0' // TODO get from config
    
    const allLevels = [ 'A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2']
    const currentGrammarLevels = allLevels.slice(0, allLevels.indexOf(userGrammarLevel) + 2)
    let userGrammarOverview = await db.getUserGrammarTopicsOverview(userId, currentGrammarLevels);
    userGrammarOverview = await formatUserGrammarTopicsOverview(userGrammarOverview);

    const currentVocabularyLevels = allLevels.slice(0, allLevels.indexOf(userVocabularyLevel) + 2)
    let userVocabularyOverview = await db.getUserVocabularyTopicsOverview(userId, currentVocabularyLevels);
    userVocabularyOverview = await formatUserVocabularyTopicsOverview(userVocabularyOverview);

    // console.log("userGrammarOverview", userGrammarOverview)
    // console.log("userVocabularyOverview", userVocabularyOverview)

    const SYSTEM_TEMPLATE = `You are an AI language Tutor. You are responsible to select the subtopic the user should learn next.
    Here is the list of available grammar topics and a short report if the user has finished or started learning them:
    {userGrammarOverview}

    Here is the list of available vocabulary topics and a short report if the user has finished or started learning them:
    {userVocabularyOverview}

    Format your response in json format with the following keys:
    - topic_type (string): the type of the topic you selected ("grammar" or "vocabulary").
    - subtopic_id (integer): the id of the subtopic you selected.
    - reason (string): the reason why you selected this subtopic.

    Only return JSON.
  `

    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["system", SYSTEM_TEMPLATE], // system message
    ])

    const parser = StructuredOutputParser.fromZodSchema(z.object({
        topic_type: z.string(),
        subtopic_id: z.number(),
        reason: z.string(),
        }))

    const chain = RunnableSequence.from([
      {
        userGrammarOverview: (i) => userGrammarOverview,
        userVocabularyOverview: (i) => userVocabularyOverview,
      },
      promptTemplate,
      jsonLlm,    
      parser,
    ])

    const response = await chain.invoke([
        userGrammarOverview,
        userVocabularyOverview,
    ],
    )
    console.log("############ topic selection ############")
    console.log("topic selected", response)
    // update topics in state
    return  { newTopic: response, nextNode: response.topic_type, userVocabularyOverview, userGrammarOverview }
  }

  export default topicSelection;
