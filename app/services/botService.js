import dotenv from "dotenv";
import OpenAI from "openai";
import { PassThrough } from "stream";
import { Buffer } from "buffer";
import SpeechService from "./speechService.js";
import systemPrompt from "../settings/settings.prompt.json" with { type: "json" };
import { ObjectId } from "mongodb";
import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { JsonOutputParser } from "@langchain/core/output_parsers";
import { createStuffDocumentsChain } from "langchain/chains/combine_documents";
import { MessagesPlaceholder } from "@langchain/core/prompts";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { ConversationChain } from "langchain/chains";
import { BufferMemory } from "langchain/memory";
//import { Messages } from "openai/resources/beta/threads/messages/messages.js";
import { ChatMessageHistory } from "langchain/memory";
import { LLMChain } from "langchain/chains";
import {
  createConversationPrompt,
  createWordExplanationPrompt,
  createSuggestionPrompt,
  createReadingTextGenerationPrompt,
  createReadingComprehensionChatPrompt,
} from "../data/prompts.js";

import { CHAT_EVENTS } from "../sockets/events/chatEvents.js";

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
  constructor(uiLanguage, studyLanguage, userName) {
    // this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
    // this.chatModel = new ChatOpenAI({
    //     openAIApiKey: process.env.OPEN_AI_KEY,
    // });
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.userName = userName;
    this.character = "teacher";
    this.mode = "grammarCorrection";
    this.level = "absolute beginner (A0 according to CEFR)";

    // this.speechService = new SpeechService(studyLanguage);

    this.chatModel = new ChatOpenAI({
      model: "gpt-4o",
      openAIApiKey: process.env.OPEN_AI_KEY,
      temperature: 0.5,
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
      const explainWordPrompt = createWordExplanationPrompt();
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
      console.log("[BotService.conversation] Starting conversation with:", {
        studyLanguage: this.studyLanguage,
        uiLanguage: this.uiLanguage,
        mode: this.mode,
        hasVocabWords: !!this.vocabWords,
      });

      let conversationPrompt = createConversationPrompt(
        this.character,
        this.mode,
        true,
        this.vocabWords
      );
      let input = {
        input: userMessage,
        history: this.chatHistory,
        studyLanguage: languageMapper[this.studyLanguage],
        userName: this.userName,
        level: this.level,
        // userContext: languageInstructions,
      };
      const messageId = new ObjectId();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        conversationPrompt,
        new MessagesPlaceholder("history"),
        ["user", "{input}"],
      ]);

      const chain = chatPrompt
        .pipe(this.chatModel)
        .pipe(this.stringOutputParser);
      // console.log("chat history", this.chatHistory);
      // let languageInstructions = `Always speak ${languageMapper[this.studyLanguage]}.`
      // if (['ru', 'jp', 'cn'].includes(this.studyLanguage)) {
      //   languageInstructions += " Always use punctuation to show end of sentence."
      // }
      const stream = await chain.stream(input);

      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
      console.log('[BotService.conversation] Creating SpeechService with language:', this.studyLanguage);
      const speechService = new SpeechService(this.studyLanguage);
      for await (const chunk of stream) {
        if (chunk) {
          response += chunk;
          textBuffer += chunk;

          // check if buffer is full sentence by checking for punctuation
          // if (!["ru", "jp", "cn"].includes(this.studyLanguage)) {
          //   if (textBuffer.match(/[\.\?\!]/g)) {
          //     const arrayBuffer = await speechService.synthesizeSpeech(
          //       textBuffer
          //     );
          //     const audioBuffer = Buffer.from(arrayBuffer);
          //     console.log("response chunk", textBuffer);
          //     socket.emit("message", {
          //       messageId: messageId.toString(),
          //       sender: "bot",
          //       blobUrl: "",
          //       text: textBuffer,
          //       arrayBuffer: arrayBuffer,
          //     });
          //     textBuffer = "";
          //   }
          // }
        }
      }
      const arrayBuffer = await speechService.synthesizeSpeech(textBuffer);
      // const audioBuffer = Buffer.from(arrayBuffer);
      // arraybuffer to base64
      const audioBuffer = Buffer.from(arrayBuffer);
      const base64 = audioBuffer.toString("base64");

      console.log("response chunk", textBuffer);
      // console.log("array buffer", arrayBuffer);
      socket.emit(CHAT_EVENTS.BOT_MESSAGE, {
        messageId: messageId.toString(),
        sender: "bot",
        blobUrl: `data:audio/wav;base64,${base64}`,
        text: textBuffer,
        arrayBuffer: base64,
      });
      // if (["ru", "jp", "cn"].includes(this.studyLanguage)) {
      //   const arrayBuffer = await speechService.synthesizeSpeech(textBuffer);
      //   const audioBuffer = Buffer.from(arrayBuffer);
      //   console.log("response chunk", textBuffer);
      //   socket.emit("message", {
      //     messageId: messageId,
      //     sender: "bot",
      //     blobUrl: "",
      //     text: textBuffer,
      //     arrayBuffer: arrayBuffer,
      //   });
      //   textBuffer = "";
      // }
      this.chatHistory.push(new HumanMessage(userMessage));
      this.chatHistory.push(new AIMessage(response));
      this.chatHistroyString += `User: ${userMessage}\nAi: ${response}\n`;
      // console.log("chat history", this.chatHistory);
      console.log("chat history string:", this.chatHistroyString);
      return response;
    } catch (error) {
      console.error("Error during chat completion: ", error);
      throw error;
    }
  }

  async generateSuggestions() {
    try {
      let suggestionPrompt;
      if (this.chatHistroyString === "") {
        console.log("starter");
        suggestionPrompt = createSuggestionPrompt(
          true
        );
      } else {
        console.log("suggestion");
        suggestionPrompt = createSuggestionPrompt(
          false,
        );
      }
      const chatPrompt = ChatPromptTemplate.fromMessages([suggestionPrompt]);
      const chain = chatPrompt.pipe(this.chatModel);
      const conversation = this.chatHistroyString ?? "";
      const response = await chain.invoke({
        conversation: conversation,
        uiLanguage: languageMapper[this.uiLanguage],
        studyLanguage: languageMapper[this.studyLanguage],
        userName: this.userName,
        level: this.level,
      });
      console.log("response", response);
      console.log("conversation", conversation);
      let suggestions = response.content;
      return suggestions;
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

  resetHistory() {
    this.chatHistory = [];
    this.chatHistroyString = "";

    // Reset mode and vocab words to default
    if (this.mode !== "readingComprehension") {
      console.log("[BotService.resetHistory] Resetting mode from", this.mode, "to grammarCorrection");
      this.mode = "grammarCorrection";
      this.vocabWords = undefined;
    }
  }

  /**
   * Generate reading text based on vocabulary and difficulty level
   */
  async generateReadingText(vocabularyItems, difficultyLevel) {
    try {
      console.log("[BotService] Generating reading text", {
        vocabCount: vocabularyItems.length,
        difficultyLevel,
      });

      // Calculate target word count based on difficulty
      const baseWordCount = 40;
      const targetWordCount = baseWordCount + (difficultyLevel - 1) * 20; // 40, 60, 80, 100, 120

      // Calculate minimum vocabulary usage (use more vocab at higher levels)
      const minVocabPercentage = 0.5 + (difficultyLevel - 1) * 0.1; // 50%, 60%, 70%, 80%, 90%
      const minVocabUsage = 3 //Math.ceil(vocabularyItems.length * minVocabPercentage);

      // Format vocabulary words
      const vocabularyWords = vocabularyItems
        .map((item) => item.studyLanguageText)
        .join(", ");

      const readingPrompt = createReadingTextGenerationPrompt();
      const chatPrompt = ChatPromptTemplate.fromMessages([readingPrompt]);
      const chain = chatPrompt.pipe(this.chatModel);

      const response = await chain.invoke({
        studyLanguage: languageMapper[this.studyLanguage],
        vocabularyWords,
        difficultyLevel,
        targetWordCount,
        minVocabUsage,
      });

      const generatedText = response.content.trim();

      console.log("[BotService] Generated reading text", {
        textLength: generatedText.split(/\s+/).length,
        targetLength: targetWordCount,
      });

      return generatedText;
    } catch (error) {
      console.error("[BotService] Error generating reading text:", error);
      throw error;
    }
  }

  /**
   * Initialize reading comprehension chat session
   */
  async initReadingComprehensionChat(readingText, difficultyLevel) {
    try {
      console.log("[BotService] Initializing reading comprehension chat", {
        textLength: readingText.split(/\s+/).length,
        difficultyLevel,
      });

      // Set mode to reading comprehension
      this.mode = "readingComprehension";
      this.readingText = readingText;
      this.readingDifficulty = difficultyLevel;
      this.comprehensionQuestionsAsked = 0;
      this.comprehensionCorrectAnswers = 0;

      // Reset chat history for comprehension session
      this.resetHistory();

      const comprehensionPrompt = createReadingComprehensionChatPrompt();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        comprehensionPrompt,
        new MessagesPlaceholder("chat_history"),
        ["human", "{input}"],
      ]);

      const chain = chatPrompt.pipe(this.chatModel);

      // Generate first question
      const response = await chain.invoke({
        studyLanguage: languageMapper[this.studyLanguage],
        readingText,
        difficultyLevel,
        chat_history: this.chatHistory,
        input: "Start the comprehension check with the first question.",
      });

      const firstQuestion = response.content;
      this.chatHistory.push(new HumanMessage("Start the comprehension check with the first question."));
      this.chatHistory.push(new AIMessage(firstQuestion));
      this.comprehensionQuestionsAsked = 1;

      console.log("[BotService] First comprehension question generated");

      return firstQuestion;
    } catch (error) {
      console.error("[BotService] Error initializing reading comprehension:", error);
      throw error;
    }
  }

  /**
   * Continue reading comprehension chat
   */
  async continueReadingComprehension(userAnswer, socket) {
    try {
      console.log("[BotService] Processing comprehension answer", {
        questionsAsked: this.comprehensionQuestionsAsked,
        answerLength: userAnswer?.length,
      });

      if (!userAnswer || !this.readingText) {
        throw new Error("Missing user answer or reading text");
      }

      const comprehensionPrompt = createReadingComprehensionChatPrompt();
      const chatPrompt = ChatPromptTemplate.fromMessages([
        comprehensionPrompt,
        new MessagesPlaceholder("chat_history"),
        ["human", "{input}"],
      ]);

      const chain = chatPrompt.pipe(this.chatModel);

      const response = await chain.invoke({
        studyLanguage: languageMapper[this.studyLanguage],
        readingText: this.readingText,
        difficultyLevel: this.readingDifficulty,
        chat_history: this.chatHistory,
        input: userAnswer,
      });

      const botResponse = response.content;

      // Track if answer was correct (simple heuristic based on response)
      const isCorrect = this.evaluateComprehensionResponse(botResponse);
      if (isCorrect) {
        this.comprehensionCorrectAnswers += 1;
      }

      this.chatHistory.push(new HumanMessage(userAnswer));
      this.chatHistory.push(new AIMessage(botResponse));

      // Check if bot is asking another question
      if (botResponse.includes("?")) {
        this.comprehensionQuestionsAsked += 1;
      }

      // Generate audio for the response
      const speechService = new SpeechService(this.studyLanguage);
      const arrayBuffer = await speechService.synthesizeSpeech(botResponse);
      const audioBuffer = Buffer.from(arrayBuffer);
      const base64 = audioBuffer.toString("base64");

      // Send response with audio
      socket.emit("readingComprehensionMessage", {
        messageId: `comprehension-${Date.now()}`,
        sender: "bot",
        text: botResponse,
        blobUrl: `data:audio/wav;base64,${base64}`,
        arrayBuffer: base64,
        questionsAsked: this.comprehensionQuestionsAsked,
        isComplete: this.comprehensionQuestionsAsked >= 4 && !botResponse.includes("?"),
      });

      console.log("[BotService] Comprehension response sent", {
        questionsAsked: this.comprehensionQuestionsAsked,
        correctAnswers: this.comprehensionCorrectAnswers,
      });

      return {
        text: botResponse,
        isComplete: this.comprehensionQuestionsAsked >= 4 && !botResponse.includes("?"),
        score: this.calculateComprehensionScore(),
      };
    } catch (error) {
      console.error("[BotService] Error in reading comprehension:", error);
      throw error;
    }
  }

  /**
   * Simple heuristic to evaluate if answer was correct
   */
  evaluateComprehensionResponse(botResponse) {
    const positiveIndicators = [
      "correct",
      "right",
      "exactly",
      "good",
      "well done",
      "perfect",
      "yes",
      "great",
      "richtig",
      "genau",
      "gut",
      "perfekt",
      "ja",
      "correcto",
      "bien",
      "sí",
      "exactement",
      "oui",
      "esatto",
      "bene",
    ];

    const negativeIndicators = [
      "not quite",
      "not exactly",
      "incorrect",
      "wrong",
      "no",
      "nicht ganz",
      "falsch",
      "nein",
      "no es",
      "incorrecto",
      "pas tout à fait",
      "non",
      "non esatto",
    ];

    const lowerResponse = botResponse.toLowerCase();

    const hasPositive = positiveIndicators.some(indicator =>
      lowerResponse.includes(indicator)
    );

    const hasNegative = negativeIndicators.some(indicator =>
      lowerResponse.includes(indicator)
    );

    // If has positive and no negative, consider correct
    return hasPositive && !hasNegative;
  }

  /**
   * Calculate comprehension score
   */
  calculateComprehensionScore() {
    if (this.comprehensionQuestionsAsked === 0) return 0;

    const score = Math.round(
      (this.comprehensionCorrectAnswers / Math.min(this.comprehensionQuestionsAsked, 4)) * 100
    );

    return Math.min(100, Math.max(0, score));
  }
}

export default BotService;
