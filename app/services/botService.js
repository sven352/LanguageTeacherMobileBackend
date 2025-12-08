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
      console.log("conversation language", this.studyLanguage);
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
      console.log("chat history", this.chatHistory);
      // let languageInstructions = `Always speak ${languageMapper[this.studyLanguage]}.`
      // if (['ru', 'jp', 'cn'].includes(this.studyLanguage)) {
      //   languageInstructions += " Always use punctuation to show end of sentence."
      // }
      const stream = await chain.stream(input);

      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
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
      console.log("array buffer", arrayBuffer);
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
      console.log("chat history", this.chatHistory);
      console.log("chat history string", this.chatHistroyString);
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
}

export default BotService;
