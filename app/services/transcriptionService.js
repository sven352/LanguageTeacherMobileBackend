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

    async transcribe(arrayBuffer, fileExtension = '.m4a') {
        try {
            const buffer = Buffer.from(arrayBuffer)
            const filename = `temp${fileExtension}`;
            // save audio to file
            fs.writeFileSync(filename, buffer);

            const response = await this.openai.audio.transcriptions.create({
                file: await toFile(buffer, filename),
                model: 'whisper-1'
            });

            console.log("Transcription response: ", response);
            return response.text;
        } catch (error) {
            console.error("Error during transcription: ", error);
            throw error;
        }
    }
}

export default TranscriptionService;
