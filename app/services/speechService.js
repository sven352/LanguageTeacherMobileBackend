import dotenv from 'dotenv';
import sdk from 'microsoft-cognitiveservices-speech-sdk';
import config from '../../config/config.js';

dotenv.config();

class SpeechService {
    constructor(studyLanguage) {
        // initialize speech service
        console.log('speech construct', config.AZURE.AZURE_SPEECH_REGION)
        
        // Map 'en' to 'us' for English if needed
        const voiceLanguage = studyLanguage === 'en' ? 'us' : studyLanguage;
        
        console.log('[SpeechService] Input studyLanguage:', studyLanguage)
        console.log('[SpeechService] Using voice language:', voiceLanguage)
        console.log('[SpeechService] Voice config:', config.AZURE.AZURE_SPEECH_VOICE[voiceLanguage])
        
        this.studyLanguage = String(studyLanguage)
        this.speechConfig = sdk.SpeechConfig.fromSubscription(process.env.AZURE_SPEECH_API_KEY, config.AZURE.AZURE_SPEECH_REGION)
        this.speechConfig.speechSynthesisVoiceName = config.AZURE.AZURE_SPEECH_VOICE[voiceLanguage]
        
        if (!this.speechConfig.speechSynthesisVoiceName) {
            console.error('[SpeechService] WARNING: No voice found for language:', voiceLanguage, '- falling back to en-US')
            this.speechConfig.speechSynthesisVoiceName = config.AZURE.AZURE_SPEECH_VOICE['us']
        }
        
        // this.synthesizer = new sdk.SpeechSynthesizer(this.speechConfig, null)
        this.audioFile = 'audio_response.wav'
        this.audioConfig = sdk.AudioConfig.fromAudioFileOutput(this.audioFile)
        this.synthesizer = new sdk.SpeechSynthesizer(this.speechConfig, this.audioConfig)
    }
    async synthesizeSpeech(text) {
        console.log('synthesizeSpeech', text)
        console.log('synthesizeSpeech', this.studyLanguage)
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
                    console.log("synthesizer error", error);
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
