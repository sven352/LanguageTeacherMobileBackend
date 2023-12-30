import dotenv from 'dotenv';
import sdk from 'microsoft-cognitiveservices-speech-sdk';
import { promisify } from 'util';
import config from '../../config/config.js';

dotenv.config();

class SpeechService {
    constructor() {
        this.audioFile = 'audio.wav'
        console.log(config.AZURE.AZURE_SPEECH_REGION)
        this.speechConfig = sdk.SpeechConfig.fromSubscription(process.env.AZURE_SPEECH_API_KEY, config.AZURE.AZURE_SPEECH_REGION)
        this.speechConfig.speechSynthesisVoiceName = config.AZURE.AZURE_SPEECH_VOICE
        this.audioConfig = sdk.AudioConfig.fromAudioFileOutput(this.audioFile)
        this.synthesizer = new sdk.SpeechSynthesizer(this.speechConfig, this.audioConfig)
    }
    synthesizeSpeech(text) {
        this.synthesizer.speakTextAsync(
            text,
            result => {
                if (result) {
                    this.synthesizer.close();
                    return result.audioData;
                }
            },
            error => {
                console.log(error);
                this.synthesizer.close();
            });        
    }
}

export default SpeechService;
