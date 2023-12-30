import { useState, useEffect, useContext } from "react";
import Title from "./Title";
import RecordMessage from "./RecordMessage";

import { UserContext } from "../context/user";
import { User } from "../types/UserType";

import MessageList from "./MessageList"; // New component for rendering messages
import SendPromptInput from "./SendPromptInput"; // New component for sending text messages
import useSocket from "../hooks/useSocket"; // Custom hook for Socket.IO
import { Message } from "../types/MessageType";
import { Navigate } from "react-router-dom";

const ControllerSocket = () => {
  // initialize messages with empty array
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [redirect, setRedirect] = useState(false);

  // check if user is logged in
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }

  const socket = useSocket("http://localhost:8000", token); // Custom hook for socket connection

  // Send audio to server
  const handleSendAudio = async (blobUrl: string) => {
    try {
      setIsLoading(true);
      const messageId = Date.now();
      const userMessage: Message = {
        id: messageId,
        sender: "user",
        blobUrl,
        text: "",
        blob: null,
        isComplete: true,
      };
      setMessages((prev) => [...prev, userMessage]);

      // get wav file from blobUrl
      const audioBlob = await fetch(blobUrl).then((res) => res.blob()); // Convert blobUrl to blob
      const arrayBuffer = await audioBlob.arrayBuffer(); // Convert blob to arrayBuffer
      // const audioData = new Uint8Array(arrayBuffer); // Convert arrayBuffer to Uint8Array
      // prepare and send the audio message
      const audioMessage = {
        messageId: messageId,
        audioData: arrayBuffer,
      };
      if (!socket) {
        console.log("No socket connection available");
        throw new Error("No socket connection available");
      }
      socket.emit("audioMessage", audioMessage);
    } catch (error) {
      console.log("Error sending audio:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Send text to server
  const handleSendPrompt = () => {
    try {
      setIsLoading(true);
      const messageId = Date.now();
      const userMessage: Message = {
        id: messageId,
        sender: "user",
        blobUrl: "",
        text: prompt,
        blob: null,
        isComplete: true,
      };
      setMessages((prev) => [...prev, userMessage]);

      if (!socket) {
        console.log("No socket connection available");
        throw new Error("No socket connection available");
      }
      socket.emit("textMessage", { text: prompt, messageId });
      setPrompt("");
    } catch (error) {
      console.log("Error sending prompt:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSendPrompt();
    }
  };

  const handleMessage = (newMessage: Message) => {
    setMessages((prevMessages) => {
      const existingMessageIndex = prevMessages.findIndex(
        (message) => message.id === newMessage.id
      );

      if (existingMessageIndex !== -1) {
        return prevMessages.map((message, index) =>
          index === existingMessageIndex
            ? { ...message, text: (message.text ?? "") + newMessage.text }
            : message
        );
      }
      return [...prevMessages, newMessage];
    });
  };

  // useEffect(() => {
  //   console.log("Messages state after update:", messages);
  // }, [messages]);

  useEffect(() => {
    if (socket) {
      // Listen for new messages from the server
      socket.on("message", (newMessage: Message) => {
        handleMessage(newMessage);
      });

      // socket.on("userMessage", (newMessage: Message) => {
      //   setMessages((prev) => [...prev, newMessage]);
      // });
      // Listen for unauthorized events from the server (sent if token could not be verified. E.g if token has expired)
      socket.on("unauthorized", () => {
        setRedirect(true);
      });

      // Listen for disconnects
      socket.on("disconnect", () => {
        console.warn("Disconnected from server");
      });
    }
    return () => {
      socket?.off("message");
    };
  }, [socket]);

  if (redirect) {
    return <Navigate to="/login" />;
  }

  return (
    <div className="h-screen overflow-y-hidden">
      <Title setMessages={setMessages} token={token} />
      <div className="flex flex-col justify-between h-full overflow-y-scroll pb-96">
        <MessageList messages={messages} isLoading={isLoading} />
        <div
          onKeyDown={handleKeyPress}
          className="fixed bottom-0 w-full py-6 border-t text-center bg-sky-800">
          <SendPromptInput
            prompt={prompt}
            setPrompt={setPrompt}
            handleSendPrompt={handleSendPrompt}
          />
          <RecordMessage handleStopRecording={handleSendAudio} />
        </div>
      </div>
    </div>
  );
};

export default ControllerSocket;
