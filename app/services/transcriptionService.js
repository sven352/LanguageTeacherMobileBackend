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
        const filename = `temp${fileExtension}`;
        
        try {
            const buffer = Buffer.from(arrayBuffer)
            
            // Validate buffer has content
            if (buffer.length === 0) {
                throw new Error('Audio buffer is empty');
            }
            
            // Log buffer info for debugging
            console.log(`Transcribing audio: ${buffer.length} bytes, extension: ${fileExtension}`);
            
            // Basic file signature validation
            const isValidAudio = this.validateAudioBuffer(buffer, fileExtension);
            if (!isValidAudio) {
                console.warn(`Audio validation failed for ${fileExtension}, but attempting transcription anyway`);
            }
            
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

            // Clean up temp file
            try {
                if (fs.existsSync(filename)) {
                    fs.unlinkSync(filename);
                }
            } catch (cleanupErr) {
                console.warn(`Failed to cleanup temp file ${filename}:`, cleanupErr.message);
            }

            console.log("Transcription response: ", response);
            return response.text;
        } catch (error) {
            // Clean up temp file in case of error
            try {
                if (fs.existsSync(filename)) {
                    fs.unlinkSync(filename);
                }
            } catch (cleanupErr) {
                console.warn(`Failed to cleanup temp file ${filename}:`, cleanupErr.message);
            }
            
            console.error("Error during transcription: ", error);
            throw error;
        }
    }

    validateAudioBuffer(buffer, fileExtension) {
        if (buffer.length < 4) return false;
        
        // Check file signatures (magic numbers)
        const signature = buffer.slice(0, 12);
        
        switch (fileExtension) {
            case '.m4a':
            case '.mp4':
                // MP4/M4A files typically start with 'ftyp' at bytes 4-8
                const ftypIndex = buffer.indexOf('ftyp', 0, 'utf8');
                return ftypIndex >= 0 && ftypIndex < 20;
                
            case '.webm':
                // WebM files start with EBML header (0x1A45DFA3)
                return signature[0] === 0x1A && signature[1] === 0x45 && 
                       signature[2] === 0xDF && signature[3] === 0xA3;
                
            case '.ogg':
            case '.oga':
                // Ogg files start with "OggS"
                return signature[0] === 0x4F && signature[1] === 0x67 && 
                       signature[2] === 0x67 && signature[3] === 0x53;
                
            case '.wav':
                // WAV files start with "RIFF" and contain "WAVE"
                return signature[0] === 0x52 && signature[1] === 0x49 && 
                       signature[2] === 0x46 && signature[3] === 0x46;
                
            default:
                return true; // Assume valid for unknown types
        }
    }
}

export default TranscriptionService;
