import spawn from "child_process";
import { verifyTokenSocket } from "../utils/verifyToken.js";
import TranscriptionService from "../services/transcriptionService.js";
import BotService from "../services/botService.js";
import TranslationService from "../services/translationService.js";
import { Message, AudioMessage } from "../models/messageModel.js"; // Adjust the path as necessary
console.log("Initializing chatSocketHandler");
// import processText from '../utils/processText.js';

const chatSocketHandler = (socket) => {
  const transcriptionService = new TranscriptionService();
  const botService = new BotService();
  socket.use(verifyTokenSocket(socket));
  socket.on("audioMessage", async (data) => {
    const { messageId, audioData } = data;
    console.log("messageId", messageId);
    let transcript = "";
    try {
    transcript = await transcriptionService.transcribe(audioData);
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
      language: "english", // TODO: get language from user"
    });
    const audioMessage = new AudioMessage({
      user_Id: socket.decoded.id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: transcript,
      role: "user",
      language: "english", // TODO: get language from user"
      audioData: audioData,
    });

    await message.save();
    await audioMessage.save();
    // socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'botMessage' });
  });

  socket.on("textMessage", async (data) => {
    const { text, messageId } = data;
    console.log("text", text);
    await botService.conversation(text, socket);

    ///SAVE TEXT MESSAGES USER
    const message = new Message({
      user_Id: socket.decoded.id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: text,
      role: "user",
      language: "english", // TODO: get language from user"
    });
    await message.save();
    // socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: botMessage });
  });

  socket.on("translateMessage", async (data) => {
    const translationService = new TranslationService();
    const { text, messageId, targetLanguage } = data;
    console.log("text", text);
    const translatedText = await translationService.translate(
      text,
      targetLanguage
    );
    socket.emit("translated", { id: messageId, text: translatedText });
  });

  socket.on("explainWord", async (data) => {
    const { message, word, messageId, firstLanguage } = data;
    const displayText = await botService.explainWord(
      message,
      word,
      firstLanguage
    );
    socket.emit("wordExplained", { id: messageId, displayText: displayText, explainedWord: word });
  });

  // socket.on('resetChatHistory', async (data) => {
  //     botService.chatHistory = [];
  //     socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'Chat history reset' });
  // });

  socket.on("disconnect", () => {
    console.log("User disconnected", socket.id);
  });
};

export default chatSocketHandler;
