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

    async transcribe(arrayBuffer, fileExtension = '.m4a', language = null, prompt = null) {
        try {
            const buffer = Buffer.from(arrayBuffer)
            const filename = `temp${fileExtension}`;
            // save audio to file
            fs.writeFileSync(filename, buffer);

            const transcriptionOptions = {
                file: await toFile(buffer, filename),
                model: 'whisper-1'
            };

            // Add language parameter if provided to improve accuracy for short audio clips
            if (language) {
                transcriptionOptions.language = language;
                console.log(`Transcribing with language hint: ${language}`);
            }

            // Add prompt parameter to guide transcription towards expected text
            // This helps with vocabulary recognition and proper spelling
            if (prompt) {
                transcriptionOptions.prompt = prompt;
                console.log(`Transcribing with prompt hint: ${prompt}`);
            }

            const response = await this.openai.audio.transcriptions.create(transcriptionOptions);

            console.log("Transcription response: ", response);
            return response.text;
        } catch (error) {
            console.error("Error during transcription: ", error);
            throw error;
        }
    }
}

export default TranscriptionService;
