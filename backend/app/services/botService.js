import dotenv from "dotenv";
import OpenAI from "openai";
import { PassThrough } from "stream";
import { Buffer } from "buffer";
import SpeechService from "./speechService.js";
import systemPrompt from "../settings/settings.prompt.json" assert { type: "json" };

import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { JsonOutputParser } from "@langchain/core/output_parsers";
import { createStuffDocumentsChain } from "langchain/chains/combine_documents";
import { MessagesPlaceholder } from "@langchain/core/prompts";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { ConversationChain } from "langchain/chains";
import { BufferMemory } from "langchain/memory";
import { Messages } from "openai/resources/beta/threads/messages/messages.js";
import { ChatMessageHistory } from "langchain/memory";
import { LLMChain } from "langchain/chains";

dotenv.config();

class BotService {
  constructor() {
    // this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
    // this.chatModel = new ChatOpenAI({
    //     openAIApiKey: process.env.OPEN_AI_KEY,
    // });
    this.systemPrompt = [systemPrompt[0].role, systemPrompt[0].content]; // 'You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words. Here is some information about the user: {userContext}'
    this.explainWordPrompt = [
      "human", 
      "Provide dictionary like explanation for the word {word} that is used in the text {text}. If the word is a contraction, only explain and translate the contraction. For translation and explaination use the language {firstLanguage} Format your response in json format with the following keys:\n\
'baseForm': base form of the word; mandatory; if verb use present time.\n\
'partOfSpeech': the part of speech of the word,\n\
'translation': base form of the word in the user's first language (german),\n\
'pluralForm': plural form of the word,\n\
'conjugation': list of conjugations in present tense for most relevant personal pronouns,\n\
'irregular': give a very short and very simple explanation of the word written in {firstLanguage}\n\
\n\
If one of these keys does not apply for the word, the value for this key is ''.\n\
Only return the json and nothing else.\n\
\n\
Example input: 'went' used in 'I went to a very expensive restaurant last night'; explaination language in this example is german .\n\
Example output:\n\
{{\n\
  'baseForm': 'to go',\n\
  'partOfSpeech': 'verb',\n\
  'translation': 'gehen',\n\
  'pluralForm': '',\n\
  'conjugation':'[\n\
    'I go',\n\
    'you go',\n\
    'he/she/it goes',\n\
    'we go',\n\
    'they g'\n\
  ],\n\
'explaination': 'Die Vergangenheitsform von 'go' ist 'went' (ein unregelmässiges Verb)'\n\
}}"
  ]
    this.speechService = new SpeechService();

    this.chatModel = new ChatOpenAI({
      // modelName: "gpt-4",
      openAIApiKey: process.env.OPEN_AI_KEY,
    });
    this.stringOutputParser = new StringOutputParser();
    this.JsonOutputParser = new JsonOutputParser();
    this.chatHistory = [];
    console.log("bot service initialized");
  }

  async explainWord(message, word, firstLanguage) {
    try {
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.explainWordPrompt, 
      ]);
      console.log("exlain word", message, word)
      const chain = chatPrompt.pipe(this.chatModel).pipe(this.JsonOutputParser);    
      const response = await chain.invoke({
        word: word,
        text: message,
        firstLanguage: "german",
      });
      console.log("response", response)
      // extract value from json and introduce them into a text
      const displayText = `${response.baseForm} (${response.partOfSpeech}) - ${response.translation}\n\
      ${response.conjugation? response.conjugation.join("\n") : response.plural? response.plural + "(plur.)": ""}\
      ${response.irregular? "\n" + response.irregular : ""}`
      return displayText;
      // socket.emit("translated", { id: messageId, text: displayText});
    } catch (error) {
      console.error("Error during word explaination: ", error);
      throw error;
    }
  }

  async conversation(userMessage, socket) {
    // TODO: data leakage between users
    try {
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.systemPrompt,
        new MessagesPlaceholder("history"),
        ["user", "{input}"],
      ]);

      const chain = chatPrompt.pipe(this.chatModel).pipe(this.stringOutputParser);
      const stream = await chain.stream({
        input: userMessage,
        history: this.chatHistory,
        userContext: "The user is 28 years old",
      });

      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
      for await (const chunk of stream) {
        if (chunk) {
          response += chunk;
          textBuffer += chunk;

          // check if buffer is full sentence by checking for punctuation
          if (textBuffer.match(/[\.\?\!]/g)) {
            const arrayBuffer = await this.speechService.synthesizeSpeech(
              textBuffer
            );
            const audioBuffer = Buffer.from(arrayBuffer);
            socket.emit("message", {
              id: id,
              sender: "bot",
              blobUrl: "",
              text: textBuffer,
              arrayBuffer: arrayBuffer,
            });
            textBuffer = "";
          }
        }
      }
      this.chatHistory.push(new HumanMessage(userMessage));
      this.chatHistory.push(new AIMessage(response));
    } catch (error) {
      console.error("Error during chat completion: ", error);
      throw error;
    }
  }
}

export default BotService;
