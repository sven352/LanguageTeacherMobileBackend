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
import {
  createConversationPrompt,
  createWordExplanationPrompt,
  createSuggestionPrompt,
  createTopicsPrompt,
} from "../data/prompts.js";

dotenv.config();

const languageMapper = {
  de: "german",
  us: "english",
  fr: "french",
  es: "spanish",
  it: "italian",
  pt: "portuguese",
  ru: "russian",
  jp: "japanese",
  cn: "chinese",
};

class BotService {
  constructor(uiLanguage, studyLanguage) {
    // this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
    // this.chatModel = new ChatOpenAI({
    //     openAIApiKey: process.env.OPEN_AI_KEY,
    // });
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    // this.systemPrompt = [systemPrompt[0].role, systemPrompt[0].content]; // 'You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words. Here is some information about the user: {userContext}'
    // this.explainWordPrompt = createWordExplanationPrompt()
    // The example sentence should be different from the text used in the query\
    // If the word is a noun, also provide the plural form of the word. \
    // if the word is a verb, also provide the conjugation of the word in the most commonly used tense for the relevant personal pronouns. \
    // if the word is an adjective, also provide the base form comparative and superlative form of the word. \
    // If the word is a contraction, provide the long form of the contraction (base form) \
    // Else, only provide the baseform, translation and example sentence \
    // For translation and explaination use the language {uiLanguage}. Format your response in json format with the following keys:\n\
    // 'baseForm': provide base form of the word; mandatory; \n\
    // 'partOfSpeech': the part of speech of the word; language to use: {studyLanguage}\n\
    // 'translation': base form of the word in the user's first language {uiLanguage},\n\
    // 'pluralForm': plural form of the word;language to use: {studyLanguage}\n\
    // 'conjugation': list of conjugations in present tense for most relevant personal pronouns; language to use: {studyLanguage},\n\
    // 'exampleSentence': simpel and common example sentence for the word; language to use: {studyLanguage}\n\
    // 'exampleSentenceTranslation': translation of the example sentence in the user's first language {uiLanguage},\n\
    // \n\
    // If one of these keys does not apply for the word, the value for this key is ''.\n\
    // Only return the json and nothing else.\n\
    // \n\
    // Example input for 'went' used in 'I went to a very expensive restaurant last night'; explaination language in this example is german and study language is english.\n\
    // Example output:\n\
    // {{\n\
    //   'baseForm': 'to go',\n\
    //   'partOfSpeech': 'verb',\n\
    //   'translation': 'gehen',\n\
    //   'pluralForm': '',\n\
    //   'conjugation':'[\n\
    //     'I go',\n\
    //     'you go',\n\
    //     'he/she/it goes',\n\
    //     'we go',\n\
    //     'they g'\n\
    //   ],\n\
    // 'exampleSentence': 'I go to school every day',\n\
    // 'exampleSentenceTranslation': 'Ich gehe jeden Tag zur Schule'\n\
    // }}"
    // Now provide the explaination for the word ###{word}### used in the text ###{text}###. \
    // The language to use for the explaination is {uiLanguage} and the study language is {studyLanguage}."
    // ];
    this.generateFlashCardsPrompt = [
      "human",
      "Generate flashcards for the provided text.\n\
    The frontside of the flashcard should be in the language {firstLanguage}.\n\
    The backside of the flashcard should be in the language {studyLanguage}.\n\
    If the text is plain text, the flashcards should be generated for every sentence in the text.\n\
    If the text is a list, the flashcards should be generated for every item in the list.\n\
    The flashcards should be generated in JSON format.\n\
    Format your response in json format with the key 'flashcards'. The value for this key is a list containing the flashcard data. \
    For each flashcard use the following keys:\n\
    {{\n\
    'id': use item number here; \n\
    'frontHTML': text to be displayed on the frontside of the flashcard; mandatory; \n\
    'backHTML': text to be displayed on the backside of the flashcard; mandatory; \n\
    'options': three similar word as seperat items in a list; mandatory; \n\
    }}\n\
    Now generate the flashcards for the input below and return them in json format. \n\
    Input: {text}\
    ",
    ];

    // this.speechService = new SpeechService(studyLanguage);

    this.chatModel = new ChatOpenAI({
      // modelName: "gpt-4",
      openAIApiKey: process.env.OPEN_AI_KEY,
    });
    this.stringOutputParser = new StringOutputParser();
    this.JsonOutputParser = new JsonOutputParser();
    this.chatHistory = [];
    this.chatHistroyString = "";
    this.errorCount = 0;
    console.log("bot service initialized");
  }

  async explainWord(message, word) {
    try {
      const id = Date.now();
      const explainWordPrompt = createWordExplanationPrompt(this.studyLanguage);
      const chatPrompt = ChatPromptTemplate.fromMessages([explainWordPrompt]);
      console.log("exlain word", word, "in message", message);
      // const chain = chatPrompt.pipe(this.chatModel).pipe(this.JsonOutputParser);
      const chain = chatPrompt.pipe(this.chatModel);
      const response = await chain.invoke({
        word: word,
        text: message,
        uiLanguage: languageMapper[this.uiLanguage],
        studyLanguage: languageMapper[this.studyLanguage],
      });
      console.log("response", response);
      // extract value from json and introduce them into a text
      // const displayText = `${response.baseForm} (${response.partOfSpeech}) - ${response.translation}\n\
      // ${response.conjugation? response.conjugation.join("\n") : response.plural? response.plural + "(plur.)": ""}\
      // ${response.irregular? "\n" + response.irregular : ""}`

      // const displayText = `${response.baseForm} (${response.partOfSpeech}) - ${
      //   response.translation
      // }\n\
      // ${
      //   response.conjugation
      //     ? response.conjugation.join("\n")
      //     : response.plural
      //     ? response.plural + "(plur.)"
      //     : ""
      // }\n\
      // ${response.exampleSentence + "\n" + response.exampleSentenceTranslation}`;
      // return displayText;
      return response.content;
      // socket.emit("translated", { id: messageId, text: displayText});
    } catch (error) {
      console.error("Error during word explaination: ", error);
      // retry
      if (this.errorCount < 2) {
        this.errorCount++;
        console.log("retrying explain word");
        return await this.explainWord(message, word, uiLanguage);
      } else {
        this.errorCount = 0;
        return "Sorry, something went wrong. Please try again later.";
      }
    }
  }

  async conversation(userMessage, socket) {
    // TODO: data leakage between users
    try {
      console.log("conversation language", this.studyLanguage);
      const conversationPrompt = createConversationPrompt(
        "teacher",
        "RepeatASentence",
        true,
        this.studyLanguage
      );
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        conversationPrompt,
        new MessagesPlaceholder("history"),
        ["user", "{input}"],
      ]);

      const chain = chatPrompt
        .pipe(this.chatModel)
        .pipe(this.stringOutputParser);
      console.log("chat history", this.chatHistory);
      // let languageInstructions = `Always speak ${languageMapper[this.studyLanguage]}.`
      // if (['ru', 'jp', 'cn'].includes(this.studyLanguage)) {
      //   languageInstructions += " Always use punctuation to show end of sentence."
      // }
      const stream = await chain.stream({
        input: userMessage,
        history: this.chatHistory,
        studyLanguage: languageMapper[this.studyLanguage],
        // userContext: languageInstructions,
      });

      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
      const speechService = new SpeechService(this.studyLanguage);
      for await (const chunk of stream) {
        if (chunk) {
          response += chunk;
          textBuffer += chunk;

          // check if buffer is full sentence by checking for punctuation
          if (!["ru", "jp", "cn"].includes(this.studyLanguage))
            if (textBuffer.match(/[\.\?\!]/g)) {
              const arrayBuffer = await speechService.synthesizeSpeech(
                textBuffer
              );
              const audioBuffer = Buffer.from(arrayBuffer);
              console.log("response chunk", textBuffer);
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
      if (["ru", "jp", "cn"].includes(this.studyLanguage)) {
        const arrayBuffer = await speechService.synthesizeSpeech(textBuffer);
        const audioBuffer = Buffer.from(arrayBuffer);
        console.log("response chunk", textBuffer);
        socket.emit("message", {
          id: id,
          sender: "bot",
          blobUrl: "",
          text: textBuffer,
          arrayBuffer: arrayBuffer,
        });
        textBuffer = "";
      }
      this.chatHistory.push(new HumanMessage(userMessage));
      this.chatHistory.push(new AIMessage(response));
      this.chatHistroyString += `User: ${userMessage}\nBot: ${response}\n`;
      console.log("chat history", this.chatHistory);
    } catch (error) {
      console.error("Error during chat completion: ", error);
      throw error;
    }
  }

  // TODO: The generateFlashCards method recives a text from the frontend and then uses OpenAi should return an array of flashcards like the one above

  async generateSuggestions() {
    try {
      let suggestionPrompt;
      if (this.chatHistroyString === "") {
        console.log("starter");
        suggestionPrompt = createSuggestionPrompt(this.studyLanguage, true);
      } else {
        console.log("suggestion");
        suggestionPrompt = createSuggestionPrompt(this.studyLanguage, false);
      }
      const chatPrompt = ChatPromptTemplate.fromMessages([suggestionPrompt]);
      const chain = chatPrompt.pipe(this.chatModel);
      const conversation = this.chatHistroyString ?? "";
      const response = await chain.invoke({
        conversation: conversation,
        uiLanguage: languageMapper[this.uiLanguage],
        studyLanguage: languageMapper[this.studyLanguage],
      });
      console.log("response", response);
      return response.content;
    } catch (error) {
      console.error("Error during suggesting: ", error);
      if (this.errorCount < 2) {
        this.errorCount++;
        console.log("retrying explain word");
        return await this.generateSuggestions(this.studyLanguage);
      } else {
        this.errorCount = 0;
        return "Sorry, something went wrong. Please try again later.";
      }
    }
  }

  async generateTopics(category) {
    try {
      const topicsPrompt = createTopicsPrompt(this.uiLanguage);
      console.log("category", category);
      console.log("topics prompt", topicsPrompt);
      const chatPrompt = ChatPromptTemplate.fromMessages([topicsPrompt]);
      const chain = chatPrompt.pipe(this.chatModel);
      const response = await chain.invoke({
        category: category,
      });
      console.log("response", response);
      return response.content;
    } catch (error) {
      console.error("Error during topic generation: ", error);
      if (this.errorCount < 2) {
        this.errorCount++;
        console.log("retrying explain word");
        return await this.generateTopics(category, this.studyLanguage);
      } else {
        this.errorCount = 0;
        return "Sorry, something went wrong. Please try again later.";
      }
    }
  }

  async generateFlashCards(text) {
    // initialize cards
    console.log("text", text);

    try {
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.generateFlashCardsPrompt,
      ]);

      const chain = chatPrompt.pipe(this.chatModel).pipe(this.JsonOutputParser);
      const response = await chain.invoke({
        text: text,
        firstLanguage: "german",
        studyLanguage: "english",
      });
      console.log("response", response);

      return response;
    } catch (error) {
      console.error("Error during word explaination: ", error);
      throw error;
    }
  }
  resetHistory() {
    this.chatHistory = [];
    this.chatHistroyString = "";
  }
  // async getStringChatHistory() {
  //   // add User: in front if HumanMessage
  //   return this.chatHistory.map((message) => {
  //     if (message instanceof HumanMessage) {
  //       return `User: ${message.content}`;
  //     } else {
  //       return `Bot: ${message.content}`;
  //     }
  //   });
  // }
}

export default BotService;
