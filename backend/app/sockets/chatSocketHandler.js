import spawn from 'child_process';
import {verifyTokenSocket} from '../utils/verifyToken.js';
// import processAudio from '../utils/processAudio.js';
// import processText from '../utils/processText.js';

const chatSocketHandler = (socket) => {
    socket.use(verifyTokenSocket(socket));
    socket.on('audioMessage', async (data) => {
        console.log(data)
        const { messageId, audioData } = data;
        const responseText = "hello audio" //await processAudio(audioData);
        socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: responseText });
    });

    socket.on('textMessage', async (data) => {
        const { text, messageId } = data;
        console.log(text)
        const responseText = "hello text" //await processText(text);
        socket.emit('botMessage', { id: Date.now(), sender: 'bot', blobUrl: '',  text: responseText });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
};

export default chatSocketHandler;