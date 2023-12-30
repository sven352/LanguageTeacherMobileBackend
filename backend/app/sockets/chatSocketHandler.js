import spawn from 'child_process';
import {verifyTokenSocket} from '../utils/verifyToken.js';
import TranscriptionService from '../services/transcriptionService.js';
import BotService from '../services/botService.js';

const transcriptionService = new TranscriptionService();
const botService = new BotService();
// import processText from '../utils/processText.js';

const chatSocketHandler = (socket) => {
    socket.use(verifyTokenSocket(socket));
    socket.on('audioMessage', async (data) => {
        // console.log(data)
        const { messageId, audioData } = data;
        const transcript = await transcriptionService.transcribe(audioData);
        socket.emit('message', { id: messageId, sender: 'user', blobUrl: '',  text: transcript });
        const botMessage = await botService.conversation(transcript, socket);
        // socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: 'botMessage' });
    });

    socket.on('textMessage', async (data) => {
        const { text, messageId } = data;
        console.log(text)
        const botMessage = await botService.conversation(text, socket);
        // socket.emit('message', { id: Date.now(), sender: 'bot', blobUrl: '',  text: botMessage });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
};

export default chatSocketHandler;