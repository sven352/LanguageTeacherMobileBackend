import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

const useSocket = (serverUrl: string, token: string) => {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    // Initialize Socket.IO client
    const newSocket = io(serverUrl, {
      auth: { token: encodeURIComponent(token as string) }, // Fix: Added comma and specified type of token
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [serverUrl, token]);

  return socket;
};

export default useSocket;
