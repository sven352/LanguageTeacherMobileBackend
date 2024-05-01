import { useEffect, useState, useContext } from "react";
import { io, Socket } from "socket.io-client";
import { AppSettingsContext } from "../context/settings";

const useSocket = (serverUrl: string, token: string) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext);
  useEffect(() => {
    // Initialize Socket.IO client
    const newSocket = io(serverUrl, {
      auth: { token: encodeURIComponent(token as string),
        uiLanguage: uiLanguage,
        studyLanguage: studyLanguage,
      }
    });
    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [serverUrl, token, uiLanguage, studyLanguage]);

  return socket;
};

export default useSocket;
