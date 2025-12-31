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
  createTopicsPrompt,
  createRoleplayTasksPrompt,
  creatRoleplayConversationPrompt,
  fillInTheBlankExercisePrompts,
  createReadingTextGenerationPrompt,
  createReadingComprehensionChatPrompt,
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
    // this.level = "advanced (C1 according to CEFR)";
    this.roleplay = {
      active: false,
      category: "",
      topic: "",
      subtopic: "",
      tasks: "",
      currentTask: "",
      intro: "",
      persona: "",
      convPrompt: "",
    };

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
        roleplayActive: this.roleplay.active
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
      if (this.roleplay.active) {
        console.log("roleplay active");
        conversationPrompt = this.roleplay.convPrompt;
        input = {
          input: userMessage,
          history: this.chatHistory,
          subtopic: this.roleplay.subtopic,
          topic: this.roleplay.topic,
          category: this.roleplay.category,
          tasks: this.roleplay.tasks,
          currentTask: this.roleplay.currentTask,
          level: this.level,
          persona: "You are service personal.",
          userName: this.userName,
          studyLanguage: languageMapper[this.studyLanguage],
        };
      } else {
        console.log("roleplay inactive");
      }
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
      socket.emit("message", {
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
      if (this.roleplay.active) {
        if (this.roleplay.currentTask) {
          console.log("check completion");
          if (await this.checkRoleplayTaskCompletion()) {
            console.log("task completed", socket.id);
            // update currentTask using tasks
            socket.emit("roleplayTaskCompleted", {
              task: this.roleplay.currentTask,
            });
            console.log("task completed sent", socket.id);
            this.roleplay.currentTask = this.roleplay.remainingTasks.shift();
          }
        }
      }
      return response;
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
        suggestionPrompt = createSuggestionPrompt(
          true,
          this.roleplay.active ? this.roleplay.currentTask : ""
        );
      } else {
        console.log("suggestion");
        suggestionPrompt = createSuggestionPrompt(
          false,
          this.roleplay.active ? this.roleplay.currentTask : ""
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
        currentTask: this.roleplay.currentTask,
        level: this.level,
      });
      console.log("response", response);
      console.log("conversation", conversation);
      let suggestions = response.content;
      // if (this.roleplay.active) {
      //   // only take first suggestion
      //   suggestions = suggestions.split("###")[0]
      // }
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

  async generateTopics(category) {
    try {
      const topicsPrompt = createTopicsPrompt();
      console.log("category", category);
      console.log("topics prompt", topicsPrompt);
      const chatPrompt = ChatPromptTemplate.fromMessages([topicsPrompt]);
      const chain = chatPrompt.pipe(this.chatModel);
      const response = await chain.invoke({
        category: category,
        uiLanguage: languageMapper[this.uiLanguage],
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

  // Roleplay methods
  async generateRoleplayTasks(category, topic, subtopic, attempts = 0) {
    if (attempts > 3) {
      console.error("Too many attempts to generate roleplay tasks");
    } else {
      try {
        const roleplayTasksPrompt = createRoleplayTasksPrompt();
        this.roleplay.convPrompt = creatRoleplayConversationPrompt();
        console.log(roleplayTasksPrompt);
        const chatPrompt = ChatPromptTemplate.fromMessages([
          roleplayTasksPrompt,
        ]);

        const chain = chatPrompt.pipe(this.chatModel);
        console.log("category", category, "topic", topic, "subtopic", subtopic);
        const response = await chain.invoke({
          category: category,
          topic: topic,
          subtopic: subtopic,
          uiLanguage: languageMapper[this.uiLanguage],
          studyLanguage: languageMapper[this.studyLanguage],
          level: this.level,
        });
        console.log("response", response);
        const tasks = JSON.parse(response.content.replace(/'/g, '"')); // TODO parsing error catch
        // const intro = tasks.pop()
        console.log("tasks", tasks);
        // console.log("intro", intro)
        // return {roleplayIntro: intro, roleplayTasks: tasks};
        return { roleplayTasks: tasks };
      } catch (error) {
        attempts++;
        console.log("Error during roleplay creation. Retrying", attempts);
        await this.generateRoleplayTasks(category, topic, subtopic, attempts);
        // throw error;
      }
    }
  }
  async generateRoleplayIntro(category, topic, subtopic) {
    try {
      const roleplayIntorPrompt = createRoleplayIntroPrompt();
      const chatPrompt = ChatPromptTemplate.fromMessages([roleplayIntorPrompt]);

      const chain = chatPrompt.pipe(this.chatModel);
      const response = await chain.invoke({
        category: category,
        topic: topic,
        subtopic: subtopic,
      });
      console.log("response", response);

      return response;
    } catch (error) {
      console.error("Error during roleplay creation", error);
      throw error;
    }
  }
  async checkRoleplayTaskCompletion() {
    const prompt =
      "based on the chathistory, evaluate if the user has completed the roleplay task '{task}' or not. If completed, return the boolean true, else return false. Here is the chathistory: {chatHistory}\n only return true or false";
    const chatPrompt = ChatPromptTemplate.fromMessages(["system", prompt]);
    const chain = chatPrompt.pipe(this.chatModel);
    const response = await chain.invoke({
      chatHistory: this.chatHistroyString,
      task: this.roleplay.currentTask,
    });
    console.log("check completion response", response.content);
    if (response.content === "true") {
      return true;
    }
    return false;
  }

  resetHistory() {
    this.chatHistory = [];
    this.chatHistroyString = "";
    
    // Reset mode and vocab words to default unless in roleplay/reading mode
    if (!this.roleplay.active && this.mode !== "readingComprehension") {
      console.log("[BotService.resetHistory] Resetting mode from", this.mode, "to grammarCorrection");
      this.mode = "grammarCorrection";
      this.vocabWords = undefined;
    }
    
    console.log("reset history", this.roleplay);
    if (this.roleplay.active) {
      this.roleplay.remainingTasks = this.roleplay.tasks.split(" | ").slice(1);
      this.roleplay.currentTask = this.roleplay.tasks.split(" | ")[0];
      console.log("roleplay active", this.roleplay);
    }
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

  async generateFillInBlankSentence(sentence) {
    try {
      const chatPrompt = ChatPromptTemplate.fromMessages([
        ["system", fillInTheBlankExercisePrompts],
      ]);

      const chain = chatPrompt.pipe(this.chatModel);

      const response = await chain.invoke({
        sentence: sentence,
        studyLanguage: languageMapper[this.studyLanguage],
      });

      const content = response.content;
      console.log("content", content);

      // Extract JSON object from the response
      const jsonStart = content.indexOf("{");
      const jsonEnd = content.lastIndexOf("}");
      if (jsonStart !== -1 && jsonEnd !== -1) {
        const jsonString = content.substring(jsonStart, jsonEnd + 1);
        console.log("jsonString", jsonString);
        const result = JSON.parse(jsonString);
        return result;
      } else {
        throw new Error("Could not find JSON in response");
      }
    } catch (error) {
      console.error("Error during generateFillInBlankSentence:", error);
      throw error;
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
