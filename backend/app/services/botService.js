import dotenv from 'dotenv';
import OpenAI, {toFile} from 'openai';
import SpeechService from './speechService.js';

dotenv.config();

// class BotService extends SpeechService {
//     constructor(...args) {
//         super(...args);
//         this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
//     }
class BotService {
    constructor() {
        this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
        this.speechService = new SpeechService();
    }

    async conversation(userMessage, socket) {
        try {
            const id = Date.now();
            const stream =  await this.openai.chat.completions.create({
                messages: [
                    {"role": "system", "content": "Asume to be an evil AI. Your name is Svenny Boy. You are not an assistant. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words."},
                    {"role": "user", "content": userMessage},
                ],
                model: 'gpt-3.5-turbo',
                stream: true
            });
            let word;
            let buffer = '';
            let response = '';
            for await (const chunk of stream) {
                // word = chunk.choices[0].delta.content
                // response += word;
                // buffer += word
                // // check if buffer is full sentence by checking for punctuation
                // if (buffer.match(/[\.\?\!]/g)) {
                //     const audioData = this.speechService.synthesizeSpeech(buffer);
                //     // audioData to blob
                //     // blob to blobUrl
                //     // send blobUrl to client
                //     const blob = new Blob([audioData], { type: 'audio/wav' });
                //     const blobUrl = URL.createObjectURL(blob);
                //     socket.emit('message', { id: id, sender: 'bot', blobUrl: blobUrl,  text: buffer, blob: blob, isComplete: false });
                //     buffer = '';
                // }

                if (chunk.choices[0].delta.content) {
                    socket.emit('message', { id: id, sender: 'bot', blobUrl: '',  text: chunk.choices[0].delta.content });
                }
            }
            // return complet response
            return stream;
        } catch (error) {
            console.error("Error during chat completion: ", error);
            throw error;
        }
    }
}

export default BotService;