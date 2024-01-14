import dotenv from "dotenv";
import OpenAI from "openai";
import { PassThrough } from "stream";
import { Buffer } from "buffer";
import SpeechService from "./speechService.js";
import systemPrompt from "../settings/settings.prompt.json" assert { type: "json" };

dotenv.config();

class BotService {
  constructor() {
    this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
    this.speechService = new SpeechService();
  }

  async conversation(userMessage, socket) {
    try {
      const id = Date.now();
      const stream = await this.openai.chat.completions.create({
        messages: [...systemPrompt, { role: "user", content: userMessage }],
        model: "gpt-3.5-turbo",
        stream: true,
      });
      let word; // word to be added to buffer
      let textBuffer = ""; // buffer to hold words until punctuation is reached
      let response = "";
      for await (const chunk of stream) {
        word = chunk.choices[0].delta.content;
        // for await (const i of ['hello. ', 'how are you?']) {
        //     word = i;
        if (word) {
          response += word;
          textBuffer += word;
        }
        const isComplete =
          chunk.choices[0].finish_reason === "stop" ? true : false;
        console.log("response", response);
        console.log("finish_reason", chunk.choices[0].finish_reason);
        // check if buffer is full sentence by checking for punctuation
        if (textBuffer.match(/[\.\?\!]/g) && !isComplete) {
          console.log("buffer", textBuffer);
          const arrayBuffer = await this.speechService.synthesizeSpeech(
            textBuffer
          );
          console.log(arrayBuffer);
          const audioBuffer = Buffer.from(arrayBuffer);
          // const blob = new Blob([audioData], { type: 'audio/wav' });
          // console.log('send audioBuffer to FE', audioBuffer)
          socket.emit("message", {
            id: id,
            sender: "bot",
            blobUrl: "",
            text: textBuffer,
            arrayBuffer: arrayBuffer,
            isComplete: isComplete,
          });
          textBuffer = "";
        }
        if (isComplete) {
          socket.emit("message", {
            id: id,
            sender: "bot",
            blobUrl: "",
            text: "",
            arrayBuffer: new ArrayBuffer(0),
            isComplete: isComplete,
          });
        }
        // if (chunk.choices[0].delta.content) {
        //     console.log("sending message", chunk.choices[0].delta.content)
        //     socket.emit('message', { id: id, sender: 'bot', blobUrl: '',  text: chunk.choices[0].delta.content });
        // }
      }
      // return complet response
      console.log("response", response);
      // return stream;
      return response;
    } catch (error) {
      console.error("Error during chat completion: ", error);
      throw error;
    }
  }
}

export default BotService;
