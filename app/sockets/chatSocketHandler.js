import spawn from "child_process";
import { verifyTokenSocket } from "../utils/verifyToken.js";
import TranscriptionService from "../services/transcriptionService.js";
import BotService from "../services/botService.js";
import TranslationService from "../services/translationService.js";
import { Message, AudioMessage } from "../models/messageModel.js"; // Adjust the path as necessary
import SpeechService from "../services/speechService.js";
import VocabularyService from "../services/vocabularyService.js";
// console.log("Initializing chatSocketHandler");
// import processText from '../utils/processText.js';
const transcriptionService = new TranscriptionService();

const chatSocketHandler = (socket) => {
  socket.use(verifyTokenSocket(socket));
  // console.log("socket languages start:", socket.uiLanguage, socket.studyLanguage)
  socket.on("connect", () => {
    console.log("connection, creating botService")
    socket.botService = new BotService();
  });
  socket.on("startSession", async (data) => {
    console.log("startSession")
    const { roleplayActive } = data;
    console.log("roleplayActive:", roleplayActive)
    socket.botService.uiLanguage = socket.uiLanguage;
    socket.botService.studyLanguage = socket.studyLanguage;   
    socket.botService.userName = socket.decoded.username;
    socket.botService.resetHistory()
    socket.botService.roleplay.active = roleplayActive
    console.log("updated languges and rest history:", socket.uiLanguage, socket.studyLanguage, socket.botService.uiLanguage, socket.botService.studyLanguage, socket.botService.userName)
    console.log("roleplayActive", roleplayActive)
  });
  socket.on("resetChatHistory", async () => { 
    console.log("resetChatHistory")
    if (!socket.botService){
      socket.botService = new BotService();
      socket.botService.uiLanguage = socket.uiLanguage;
      socket.botService.studyLanguage = socket.studyLanguage;
      socket.botService.userName = socket.decoded.username;
    }
    socket.botService.resetHistory()
    if (socket.botService.roleplay.active) {
      socket.emit("tasksReset")
    }
    socket.emit("chatHistoryReset")
  });

  socket.on("audioMessage", async (data) => {
    const { messageId, audioData } = data;
    console.log("messageId", messageId);
    let transcript = "";
    try {
      transcript = await transcriptionService.transcribe(audioData);
      console.log("transcript", transcript);
    } catch (error) {
      console.log(error);
    }
    const audioBuffer = Buffer.from(audioData);
    const base64 = audioBuffer.toString("base64");
    socket.emit("message", {
      messageId: messageId,
      sender: "user",
      blobUrl: `data:audio/wav;base64,${base64}`,
      text: transcript,
    });
    await socket.botService.conversation(transcript, socket);

    //SAVE TRSNSCRIPTED MESSAGES USER AND AUDIO MESSAGE
    const message = new Message({
      user_Id: socket.decoded._id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: transcript,
      role: "user",
      language: socket.studyLanguage,
    });
    const audioMessage = new AudioMessage({
      user_Id: socket.decoded._id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: transcript,
      role: "user",
      language: socket.studyLanguage,
      audioData: audioData,
    });
    console.log("saving ************");
    await message.save();
    await audioMessage.save();
    console.log("saved ************");
  });

  socket.on("textMessage", async (data) => {
    const { text, messageId } = data;
    console.log("text", text);
    console.log(socket.uiLanguage, socket.studyLanguage);
    await socket.botService.conversation(text, socket);

    ///SAVE TEXT MESSAGES USER
    const message = new Message({
      user_Id: socket.decoded._id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: text,
      role: "user",
      language: socket.studyLanguage, // TODO: get language from user"
    });
    console.log("******************* to save message");
    await message.save();
  });

  socket.on("translateMessage", async (data) => {
    const translationService = new TranslationService();
    const { text, messageId } = data;
    console.log("text", text);
    const translatedText = await translationService.translate(
      text,
      socket.uiLanguage
    );
    socket.emit("translated", { messageId: messageId, text: translatedText });
  });

  socket.on("explainWord", async (data) => {
    // const botService = new BotService(socket.uiLanguage, socket.studyLanguage);
    // const { message, word, messageId } = data;
    // const displayText = await botService.explainWord(message, word);
    socket.botService.uiLanguage = socket.uiLanguage;
    socket.botService.studyLanguage = socket.studyLanguage;
    const { message, word, messageId } = data;
    const displayText = await socket.botService.explainWord(message, word);
    socket.emit("wordExplained", {
      messageId: messageId,
      displayText: displayText,
      explainedWord: word,
    });
  });

  socket.on("giveSuggestion", async () => {
    const suggestions = await socket.botService.generateSuggestions();
    socket.emit("suggestions", {
      suggestions: suggestions,
    });
  });

  socket.on("createTopics", async (data) => {
    const { category } = data;
    const topicList = await socket.botService.generateTopics(category);
    socket.emit("topicsCreated", { topics: topicList });
  });

  socket.on("getRoleplayTasks", async (data) => {
    const { category, topic, subtopic } = data;
    const {roleplayTasks} = await socket.botService.generateRoleplayTasks(category, topic, subtopic);
    socket.botService.mode = "roleplay"; // TODO: does not exist yet
    socket.botService.roleplay.active = true
    socket.botService.roleplay.tasks = roleplayTasks.join(" | ")
    socket.botService.roleplay.remainingTasks = roleplayTasks.slice(1)
    socket.botService.roleplay.intro = `${subtopic} (${topic})` // roleplayIntro.replace('intro: ', '')
    socket.botService.roleplay.currentTask = roleplayTasks[0]
    socket.botService.roleplay.subtopic = subtopic
    socket.botService.roleplay.topic = topic
    socket.botService.roleplay.category = category
  //   const roleplayTasks = [
  //     "Greet the ticket agent politely.", 
  //     "Ask for a ticket to your destination",
  //     "Thank the agent and say goodbye."
  // ]
  // const intro = "You are at the train station and you want to buy a ticket to your destination. Here are your tasks:"
    socket.emit("roleplayTasksCreated", { roleplayTasks: roleplayTasks, roleplayIntro: `${subtopic} (${topic})` });
  })

  socket.on("vocabularyAudio", async (data) => {
    const { vocAudioID, audioData } = data;
    const transcript = await transcriptionService.transcribe(audioData);
    console.log("transcript", transcript);
    // const blobUrl = URL.createObjectURL(
    //   new Blob([audioData], { type: "audio/wav" })
    // );
    socket.emit("message", {
      id: vocAudioID,
      sender: "user",
      blobUrl: "",
      text: transcript,
    });
  });

  socket.on("requestVocabulary", async () => {
    const vocabularyService = new VocabularyService();
    const vocabulary = await vocabularyService.readVocabularyFromFile(
      socket.uiLanguage,
      socket.studyLanguage
    );

    const speechService = new SpeechService(socket.studyLanguage);
    const synthesizedVocabulary = await Promise.all(
      vocabulary.A1.basic.map(async (entry) => {
        const languageWord = entry[socket.studyLanguage].word; // Get the word in the study language
        const audioData = await speechService.synthesizeSpeech(languageWord);
        return {
          ...entry,
          audioData: Buffer.from(audioData).toString("base64"), // Convert audio data to base64 string
        };
      })
    );
    socket.emit("vocabulary", { vocabulary: synthesizedVocabulary });
  });
};

export default chatSocketHandler;
