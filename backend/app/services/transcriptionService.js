import dotenv from 'dotenv';
import OpenAI, {toFile} from 'openai';
import { Readable } from 'stream';
import fs from 'fs';
dotenv.config();

class TranscriptionService {
    constructor() {
        this.openai = new OpenAI({ apiKey: process.env.OPEN_AI_KEY });
        console.log("transcription service initialized")
    }

    async transcribe(arrayBuffer) {
        try {
            const buffer = Buffer.from(arrayBuffer)
            const response = await this.openai.audio.transcriptions.create({
                file: await toFile(buffer, 'temp.wav'),
                model: 'whisper-1'
            });

            // console.log("Transcription response: ", response);
            return response.text;
        } catch (error) {
            console.error("Error during transcription: ", error);
            throw error;
        }
    }
}

export default TranscriptionService;
