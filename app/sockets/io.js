import { Server } from 'socket.io';
import config from '../../config/config.js';

let ioInstance;

export async function initIo(server) {
    ioInstance = new Server(server, {
        maxHttpBufferSize: config.FILE_UPLOAD_LIMIT || '10mb',
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
        },
    });

    return ioInstance;
}

export function getIo() {
    if (!ioInstance) throw new Error('Socket.IO not initialized');
    return ioInstance;
}