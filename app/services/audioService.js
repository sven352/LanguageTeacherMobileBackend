import dotenv from 'dotenv';
import sdk from 'microsoft-cognitiveservices-speech-sdk';
import { BlobServiceClient } from '@azure/storage-blob';
import config from '../../config/config.js';

dotenv.config();

const synthesizeSpeech = async (language, text) => {
    const speechKey = process.env.AZURE_SPEECH_API_KEY;
    const speechRegion = config.AZURE.AZURE_SPEECH_REGION;
    const voiceName = config.AZURE.AZURE_SPEECH_VOICE[String(language)]
  
    if (!speechKey || !speechRegion || !voiceName) {
        console.log("voiceName", voiceName)
      throw new Error("Missing required Azure Speech configuration.");
    }
  
    // Setup the speech configuration
    const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
    speechConfig.speechSynthesisVoiceName = voiceName;
    speechConfig.speechSynthesisLanguage = language;
    // Uncomment and adjust if you need a specific audio output format:
    // speechConfig.setSpeechSynthesisOutputFormat(speechSdk.SpeechSynthesisOutputFormat.Riff16Khz16BitMonoPcm);
  
    // Create a SpeechSynthesizer instance; no need to specify audio output config here
    const synthesizer = new sdk.SpeechSynthesizer(speechConfig);
  
    // Return a promise that resolves with the synthesized audio data
    return new Promise((resolve, reject) => {
      synthesizer.speakTextAsync(
        text,
        result => {
          // Check if synthesis was successful
          if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
            resolve(result.audioData);
          } else {
            reject(new Error("Speech synthesis failed: " + result.errorDetails));
          }
          synthesizer.close(); // Clean up resources
        },
        error => {
          synthesizer.close();
          reject(error);
        }
      );
    });
  }

const uploadAudioToBlob = async (text, audioBuffer, language) => {
    const storageConnectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
    if (!storageConnectionString) {
        throw new Error("Missing Azure Storage connection string in environment variables.");
    }

    // Create BlobServiceClient
    const blobServiceClient = BlobServiceClient.fromConnectionString(storageConnectionString);

    // Set container name - ensure the container exists or is created
    const containerName = process.env.AZURE_AUDIO_CONTAINER_NAME;
    const containerClient = blobServiceClient.getContainerClient(containerName);
    await containerClient.createIfNotExists({
        access: "blob" // "container" allows public access to blob metadata and data // TODO in azure portal set anonymous access disable for storage account
    });

    // Generate a unique blob name
    // replace non-alphanumeric characters with empty string and spaces with _
    let title = text.replace(/[^a-zA-Z0-9 ]/g, "").replace(/ /g, "_");
    // cut title to max 50-17 characters
    title = title.substring(0, Math.min(title.length, 50 - 17));
    const blobName = `${title}-${Date.now()}-${language}.wav`;
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);

    // Upload the buffer; you can update the content-type if needed.
    await blockBlobClient.uploadData(audioBuffer, {
        blobHTTPHeaders: { blobContentType: "audio/wav" }
    });

    return blockBlobClient.url;
}

const synthesizeAndStoreAudio = async (language, text) => {
    try {
      // Synthesize speech: this returns a Uint8Array
      const synthesizedAudioData = await synthesizeSpeech(language, text);
  
      // Convert Uint8Array into Buffer for upload
      const audioBuffer = Buffer.from(synthesizedAudioData);
  
      // Upload the audio file
      const audioUrl = await uploadAudioToBlob(text, audioBuffer, language);
  
      return audioUrl;
    } catch (error) {
      throw new Error("Error in synthesizeAndStoreAudio: " + error.message);
    }
  }

export default synthesizeAndStoreAudio;

// const test = async () => {
//     const text = "Hello, world!";
//     const language = "us";

//     await synthesizeAndStoreAudio(language, text);
// }

// test();