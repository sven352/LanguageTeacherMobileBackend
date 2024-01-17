import React, { useState, useContext } from "react";
import { UserContext } from "../context/user";
import { User } from "../types/UserType";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../types/MessageType";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  onTranslate: (
    messageId: number,
    text: string,
    targetLanguage: string
  ) => void;
}

const MessageList: React.FC<MessageListProps> = ({
  messages,
  isLoading,
  onTranslate,
}) => {
  // State to track which message's dropdown is open
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);

  const { firstLanguage } = useContext(UserContext) as {
    firstLanguage: string;
  };

  const handleDropdownOpen = (messageId: number, text: string) => {
    toggleDropdown(messageId);
    if (!messages.find((msg) => msg.id === messageId)?.translatedText) {
      console.log("firstLanguage", firstLanguage);
      onTranslate(messageId, text, firstLanguage); // Add actual target language
    }
  };
  // Function to toggle dropdown visibility for a specific message
  const toggleDropdown = (messageId: number) => {
    if (openDropdownId === messageId) {
      setOpenDropdownId(null); // Close the dropdown if it's already open
    } else {
      setOpenDropdownId(messageId); // Open the dropdown for the clicked message
    }
  };

  // Dropdown component
  const Dropdown = ({ translation }: { translation: string }) => (
    <div className="absolute bg-white shadow-md rounded p-3">{translation}</div>
  );

  return (
    <div className="mt-5 px-5 relative">
      {/* {" "} */}
      {/* Add relative to position the dropdown */}
      {messages.map((message, index) => (
        <div
          key={message.id}
          className={`flex ${
            message.sender === "bot" ? "justify-start" : "justify-end"
          }`}
          style={{
            position: "relative",
            zIndex:
              openDropdownId === message.id ? 1000 : messages.length - index,
          }}>
          <div className="flex flex-col mt-4 max-w-lg">
            <div
              className={`border p-4 ${
                message.sender === "bot" ? "bg-gray-100" : "bg-violet-100"
              } rounded-md shadow relative`}>
              <div className="mb-2">{message.text}</div>
              <AudioPlayer blobUrl={message.blobUrl} />
              {/* Dropdown Arrow */}
              <div
                className="absolute top-0 right-0 mt-2 mr-2 cursor-pointer"
                onClick={() =>
                  handleDropdownOpen(
                    message.id,
                    message.text || "no text found"
                  )
                }>
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 20 20"
                  fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              {/* Dropdown for the specific message */}
              {openDropdownId === message.id && (
                <Dropdown translation={message.translatedText || ""} />
              )}
            </div>
          </div>
        </div>
      ))}
      {/* Rest of your component */}
    </div>
  );
};

export default MessageList;
