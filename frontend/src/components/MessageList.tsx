import React from "react";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../types/MessageType";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
}

const MessageList: React.FC<MessageListProps> = ({ messages, isLoading }) => (
  <div className="mt-5 px-5">
    {messages.map((message, index) => (
      <div
        key={message.id || index}
        className={`flex ${
          message.sender === "bot" ? "justify-end" : "justify-start"
        }`}>
        <div className="flex flex-col mt-4 max-w-lg">
          <div className="border p-4 bg-gray-100 rounded-md shadow">
            <div className="mb-2">{message.text}</div>
            <AudioPlayer blobUrl={message.blobUrl} />
          </div>
        </div>
      </div>
    ))}

    {messages.length === 0 && !isLoading && (
      <div className="text-center font-light italic mt-10">
        Send a message...
      </div>
    )}
    {isLoading && (
      <div className="text-center font-light italic mt-10 animate-pulse">
        Loading...
      </div>
    )}
  </div>
);

export default MessageList;
