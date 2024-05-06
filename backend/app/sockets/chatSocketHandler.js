import spawn from "child_process";
import { verifyTokenSocket } from "../utils/verifyToken.js";
import TranscriptionService from "../services/transcriptionService.js";
import BotService from "../services/botService.js";
import TranslationService from "../services/translationService.js";
import { Message, AudioMessage } from "../models/messageModel.js"; // Adjust the path as necessary
import SpeechService from "../services/speechService.js";
// console.log("Initializing chatSocketHandler");
// import processText from '../utils/processText.js';
const transcriptionService = new TranscriptionService();
const botService = new BotService();
const speechService = new SpeechService();

const chatSocketHandler = (socket) => {
  socket.use(verifyTokenSocket(socket));
  console.log(
    "socket languages start:",
    socket.uiLanguage,
    socket.studyLanguage
  );
  socket.on("startSession", async (data) => {
    const { uiLanguage, studyLanguage } = data;
    botService.uiLanguage = uiLanguage;
    botService.studyLanguage = studyLanguage;
    botService.resetHistory();
    console.log(
      "updated languges and rest history:",
      socket.uiLanguage,
      socket.studyLanguage
    );
  });

  socket.on("resetChatHistory", async () => {
    botService.resetHistory();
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
    socket.emit("message", {
      id: messageId,
      sender: "user",
      blobUrl: "",
      text: transcript,
    });
    await botService.conversation(transcript, socket);

    //SAVE TRSNSCRIPTED MESSAGES USER AND AUDIO MESSAGE
    const message = new Message({
      user_Id: socket.decoded.id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: transcript,
      role: "user",
      language: socket.studyLanguage,
    });
    const audioMessage = new AudioMessage({
      user_Id: socket.decoded.id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: transcript,
      role: "user",
      language: socket.studyLanguage,
      audioData: audioData,
    });

    await message.save();
    await audioMessage.save();
    // socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'botMessage' });
  });

  socket.on("vocabularyAudio", async (data) => {
    const { vocAudioID, audioData } = data;
    const transcript = await transcriptionService.transcribe(audioData);
    console.log("transcript", transcript);
    socket.emit("message", {
      id: vocAudioID,
      sender: "user",
      blobUrl: "",
      text: transcript,
    });
  });

  socket.on("startVocab", async (data) => {
    const { text, studyLanguage } = data;
    // read vocabulary from file
    speechService.studyLanguage = studyLanguage;
    botService.studyLanguage = studyLanguage;
    speechService.synthesizeSpeech(text);

    // send audio and speech to client
    const arrayBuffer = await speechService.synthesizeSpeech(text);
    socket.emit("vocMessage", {
      id: id,
      sender: "bot",
      blobUrl: "",
      text: text,
      arrayBuffer: arrayBuffer,
    });
  });

  socket.on("textMessage", async (data) => {
    const { text, messageId } = data;
    console.log("text", text);
    console.log(socket.uiLanguage, socket.studyLanguage);
    await botService.conversation(text, socket);

    ///SAVE TEXT MESSAGES USER
    const message = new Message({
      user_Id: socket.decoded.id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: text,
      role: "user",
      language: socket.studyLanguage, // TODO: get language from user"
    });
    await message.save();
    // socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: botMessage });
  });

  socket.on("translateMessage", async (data) => {
    const translationService = new TranslationService();
    const { text, messageId } = data;
    console.log("text", text);
    const translatedText = await translationService.translate(
      text,
      socket.uiLanguage
    );
    socket.emit("translated", { id: messageId, text: translatedText });
  });

  socket.on("explainWord", async (data) => {
    const botService = new BotService(socket.uiLanguage, socket.studyLanguage);
    const { message, word, messageId } = data;
    const displayText = await botService.explainWord(message, word);
    socket.emit("wordExplained", {
      id: messageId,
      displayText: displayText,
      explainedWord: word,
    });
  });

  socket.on("giveSuggestion", async () => {
    const suggestions = await botService.generateSuggestions();
    socket.emit("suggestions", {
      suggestions: suggestions,
    });
  });

  socket.on("createTopics", async (data) => {
    const { category } = data;
    const topicList = await botService.generateTopics(category);
    socket.emit("topicsCreated", { topics: topicList });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected", socket.id);
  });
};

export default chatSocketHandler;
