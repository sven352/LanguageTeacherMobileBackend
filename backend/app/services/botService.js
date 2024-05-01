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

const languageMapper = {
  "de": "german",
  "us": "english",
  "fr": "french",
  "es": "spanish",
  "it": "italian",
  "pt": "portuguese",
  "ru": "russian",
  "jp": "japanese",
  "cn": "chinese",
};

class BotService {
  constructor(uiLanguage, studyLanguage) {
    // this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
    // this.chatModel = new ChatOpenAI({
    //     openAIApiKey: process.env.OPEN_AI_KEY,
    // });
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.systemPrompt = [systemPrompt[0].role, systemPrompt[0].content]; // 'You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words. Here is some information about the user: {userContext}'
    this.explainWordPrompt = [
      "human",
      "Provide an explanation for the word ###{word}### that is used in the text ###{text}###. \
Always provide the baseform of the word, the translation and a very simpel, short and commonly used example sentence for the word. \
The example sentence should be different from the text used in the query\
If the word is a noun, also provide the plural form of the word. \
if the word is a verb, also provide the conjugation of the word in the most commonly used tense for the relevant personal pronouns. \
if the word is an adjective, also provide the base form comparative and superlative form of the word. \
If the word is a contraction, provide the long form of the contraction (base form) \
Else, only provide the baseform, translation and example sentence \
For translation and explaination use the language {uiLanguage}. Format your response in json format with the following keys:\n\
'baseForm': provide base form of the word; mandatory; \n\
'partOfSpeech': the part of speech of the word,\n\
'translation': base form of the word in the user's first language {uiLanguage},\n\
'pluralForm': plural form of the word,\n\
'conjugation': list of conjugations in present tense for most relevant personal pronouns; language to use: {studyLanguage},\n\
'exampleSentence': simpel and common example sentence for the word,\n\
'exampleSentenceTranslation': translation of the example sentence in the user's first language {uiLanguage},\n\
\n\
If one of these keys does not apply for the word, the value for this key is ''.\n\
Only return the json and nothing else.\n\
\n\
Example input for first language 'de' and language to use 'en' : 'went' used in 'I went to a very expensive restaurant last night'; explaination language in this example is german .\n\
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
'exampleSentence': 'I go to school every day',\n\
'exampleSentenceTranslation': 'Ich gehe jeden Tag zur Schule'\n\
}}",
    ];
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

    this.speechService = new SpeechService(studyLanguage);

    this.chatModel = new ChatOpenAI({
      // modelName: "gpt-4",
      openAIApiKey: process.env.OPEN_AI_KEY,
    });
    this.stringOutputParser = new StringOutputParser();
    this.JsonOutputParser = new JsonOutputParser();
    this.chatHistory = [];
    this.errorCount = 0;
    console.log("bot service initialized");
  }

  async explainWord(message, word, uiLanguage, studyLanguage) {
    try {
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.explainWordPrompt,
      ]);
      console.log("exlain word", word, "in message", message);
      const chain = chatPrompt.pipe(this.chatModel).pipe(this.JsonOutputParser);
      const response = await chain.invoke({
        word: word,
        text: message,
        uiLanguage: uiLanguage,
        studyLanguage: studyLanguage,
      });
      console.log("response", response);
      // extract value from json and introduce them into a text
      // const displayText = `${response.baseForm} (${response.partOfSpeech}) - ${response.translation}\n\
      // ${response.conjugation? response.conjugation.join("\n") : response.plural? response.plural + "(plur.)": ""}\
      // ${response.irregular? "\n" + response.irregular : ""}`
      const displayText = `${response.baseForm} (${response.partOfSpeech}) - ${
        response.translation
      }\n\
      ${
        response.conjugation
          ? response.conjugation.join("\n")
          : response.plural
          ? response.plural + "(plur.)"
          : ""
      }\n\
      ${response.exampleSentence + "\n" + response.exampleSentenceTranslation}`;
      return displayText;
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
      const id = Date.now();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        this.systemPrompt,
        new MessagesPlaceholder("history"),
        ["user", "{input}"],
      ]);

      const chain = chatPrompt
        .pipe(this.chatModel)
        .pipe(this.stringOutputParser);
      console.log("chat history", this.chatHistory);
      let languageInstructions = `Always speak ${languageMapper[this.studyLanguage]}.`
      if (['ru', 'jp', 'cn'].includes(this.studyLanguage)) {
        languageInstructions += " Always use punctuation to show end of sentence."
      }
      const stream = await chain.stream({
        input: userMessage,
        history: this.chatHistory,
        userContext: languageInstructions,
      });

      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
      for await (const chunk of stream) {
        if (chunk) {
          response += chunk;
          textBuffer += chunk;

          // check if buffer is full sentence by checking for punctuation
          if (!["ru", "jp", "cn"].includes(this.studyLanguage))
            if (textBuffer.match(/[\.\?\!]/g)) {
              const arrayBuffer = await this.speechService.synthesizeSpeech(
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
        const arrayBuffer = await this.speechService.synthesizeSpeech(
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
      this.chatHistory.push(new HumanMessage(userMessage));
      this.chatHistory.push(new AIMessage(response));
    } catch (error) {
      console.error("Error during chat completion: ", error);
      throw error;
    }
  }

  // TODO: The generateFlashCards method recives a text from the frontend and then uses OpenAi should return an array of flashcards like the one above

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
}

export default BotService;
