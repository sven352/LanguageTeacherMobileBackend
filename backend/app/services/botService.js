import dotenv from "dotenv";
import OpenAI from "openai";
import { PassThrough } from "stream";
import { Buffer } from "buffer";
import SpeechService from "./speechService.js";
import systemPrompt from "../settings/settings.prompt.json" assert { type: "json" };

import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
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
    this.systemPrompt = [systemPrompt[0].role, systemPrompt[0].content];
    this.speechService = new SpeechService();

    this.chatModel = new ChatOpenAI({
      openAIApiKey: process.env.OPEN_AI_KEY,
    });
    this.outputParser = new StringOutputParser();
    this.chatHistory = [];
    console.log("bot service initialized");
  }

  // transform the systemPrompt from this:
  // system prompt:  [
  //   {
  //     role: 'system',
  //     content: 'You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words. Here is some information about the user: {userContext}'
  //   }
  // ]

  // to this:
  // [
  //   "system",
  //   "You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words. Here is some information about the user: {userContext}",
  // ],

  async conversation(userMessage, socket) {
    // TODO: data leakage between users
    try {
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.systemPrompt,
        new MessagesPlaceholder("history"),
        ["user", "{input}"],
      ]);

      const chain = chatPrompt.pipe(this.chatModel).pipe(this.outputParser);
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
