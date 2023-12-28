import WebSocket from 'ws';


const initWebSocketServer = (server) => {
    const wss = new WebSocket.Server({ server });
    
    wss.on('connection', (ws) => {
        console.log('WebSocket connection established');

        ws.on('message', (message) => {
            // Handle incoming messages
        });

        ws.on('close', () => {
            // Handle connection close
        });
    });
};

export default initWebSocketServer;