import dotenv from 'dotenv';
import sdk from 'microsoft-cognitiveservices-speech-sdk';
import fs from 'fs';
import { PassThrough } from 'stream';
import { Buffer } from 'buffer';
import config from '../../config/config.js';

dotenv.config();

class SpeechService {
    constructor() {
        // initialize speech service
        console.log(config.AZURE.AZURE_SPEECH_REGION)
        this.speechConfig = sdk.SpeechConfig.fromSubscription(process.env.AZURE_SPEECH_API_KEY, config.AZURE.AZURE_SPEECH_REGION)
        this.speechConfig.speechSynthesisVoiceName = config.AZURE.AZURE_SPEECH_VOICE
        // this.synthesizer = new sdk.SpeechSynthesizer(this.speechConfig, null)
        this.audioFile = 'audio_response.wav'
        this.audioConfig = sdk.AudioConfig.fromAudioFileOutput(this.audioFile)
        this.synthesizer = new sdk.SpeechSynthesizer(this.speechConfig, this.audioConfig)
    }
    async synthesizeSpeech(text) {
        console.log('synthesizeSpeech', text)
        return new Promise((resolve, reject) => {
            this.synthesizer.speakTextAsync(
                text,
                result => {
                    const { audioData } = result;
                    // this.close()
                    // const audioFile = fs.createReadStream(this.audioFile);
                    resolve(audioData)
                    // const bufferStream = new PassThrough();
                    // bufferStream.end(Buffer.from(audioData));
                    // return bufferStream;
                },
                error => {
                    console.log(error);
                    // this.close()
                    reject(error);
                    // this.synthesizer.close();
                }
            );
        })        
    }

    close() {
        this.synthesizer.close();
    }
}

export default SpeechService;
