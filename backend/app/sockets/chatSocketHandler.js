import spawn from 'child_process';
import {verifyTokenSocket} from '../utils/verifyToken.js';
import TranscriptionService from '../services/transcriptionService.js';
import BotService from '../services/botService.js';
import TranslationService from '../services/translationService.js';

console.log('Initializing chatSocketHandler');
// import processText from '../utils/processText.js';

const chatSocketHandler = (socket) => {
    const transcriptionService = new TranscriptionService();
    const botService = new BotService();    
    socket.use(verifyTokenSocket(socket));
    socket.on('audioMessage', async (data) => {
        // console.log(data)
        const { messageId, audioData } = data;
        const transcript = await transcriptionService.transcribe(audioData);
        socket.emit('message', { id: messageId, sender: 'user', blobUrl: '',  text: transcript});
        await botService.conversation(transcript, socket);
        // socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'botMessage' });
    });

    socket.on('textMessage', async (data) => {
        const { text, messageId } = data;
        console.log('text', text)
        await botService.conversation(text, socket);
        // socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: botMessage });
    });

    socket.on('translateMessage', async (data) => {
        const translationService = new TranslationService();
        const { text, messageId, targetLanguage } = data;
        console.log('text', text)
        const translatedText = await translationService.translate(text, targetLanguage);
        socket.emit('translated', { id: messageId, text: translatedText});    
    })

    socket.on('explainWord', async (data) => {
        const { message, word, messageId, firstLanguage } = data;
        const displayText = await botService.explainWord(message, word, firstLanguage);
        socket.emit("wordExplained", { id: messageId, displayText: displayText});
    })

    // socket.on('resetChatHistory', async (data) => {
    //     botService.chatHistory = [];
    //     socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'Chat history reset' });
    // });

    socket.on('disconnect', () => {
        console.log('User disconnected', socket.id);
    });
};

export default chatSocketHandler;