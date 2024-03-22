import React, { useState, useContext, useEffect } from "react";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../../types/MessageType";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  onTranslate: (
    messageId: number,
    text: string,
    targetLanguage: string
  ) => void;
  onExplainWord: (
    message: string,
    word: string,
    messageId: number,
    firstLanguage: string
  ) => void;
}

interface WordExplanationInfo {
  messageID: number | null;
  wordIndex: number | null;
}

const MessageList: React.FC<MessageListProps> = ({
  messages,
  isLoading,
  onTranslate,
  onExplainWord,
}) => {
  // State to track which message's dropdown is open
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);
  const [wordExplanations, setWordExplanations] = useState<string | null>(null);
  const [wordExplanationInfo, setWordExplanationInfo] =
    useState<WordExplanationInfo>({
      messageID: null,
      wordIndex: null,
    });

  const { firstLanguage } = useContext(UserContext) as {
    firstLanguage: string;
  };

  const handleWordClick = (
    message: string,
    messageId: number,
    wordIndex: number,
    word: string
  ) => {
    setOpenDropdownId(null);
    // Call translation API or function for the word
    onExplainWord(message, word, messageId, firstLanguage);
    setWordExplanationInfo({
      messageID: messageId,
      wordIndex: wordIndex,
    });
  };

  const handleDropdownOpen = (messageId: number, text: string) => {
    toggleDropdown(messageId);
    if (!messages.find((msg) => msg.id === messageId)?.translatedText) {
      console.log("firstLanguage", firstLanguage);
      onTranslate(messageId, text, firstLanguage);
    }
  };
  // Function to toggle dropdown visibility for a specific message
  const toggleDropdown = (messageId: number) => {
    if (openDropdownId === messageId) {
      setOpenDropdownId(null); // Close the dropdown if it's already open
    } else {
      setWordExplanationInfo({
        messageID: null,
        wordIndex: null,
      });
      setOpenDropdownId(messageId); // Open the dropdown for the clicked message
    }
  };

  // Dropdown component
  const Dropdown = ({ translation }: { translation: string }) => (
    <div className="absolute bg-violet-500 text-violet-100 rounded p-3">
      {translation}
    </div>
  );
  const WordDropdown = ({ wordExplanation }: { wordExplanation: string }) => {
    const lines = wordExplanation.split("\n").map((line, index) => (
      <React.Fragment key={index}>
        {line}
        <br />
      </React.Fragment>
    ));

    return (
      <div className="absolute bg-violet-500 text-violet-100 rounded p-3">
        {lines}
      </div>
    );
  };

  useEffect(() => {
    const closeDropdowns = () => {
      // Close both the message translation dropdown and the word translation dropdown
      setOpenDropdownId(null);
      setWordExplanationInfo({
        messageID: null,
        wordIndex: null,
      });
    };
    // Add the event listener to the document
    document.addEventListener("click", closeDropdowns);
    // Cleanup the event listener when the component unmounts
    return () => {
      document.removeEventListener("click", closeDropdowns);
    };
  }, []);

  return (
    <div className="mt-5 px-5 relative">
      {/* {" "} */}
      {/* Add relative to position the dropdown */}
      {messages.map((message, index) => (
        <div
          key={message.id}
          className={`flex mb-4 ${
            message.sender === "bot" ? "justify-start" : "justify-end"
          }`}
          style={{
            position: "relative",
            zIndex:
              openDropdownId === message.id ? 1000 : messages.length - index,
          }}>
          <div className="flex-col max-w-lg">
            <div
              className={`p-4 ${
                message.sender === "bot"
                  ? "bg-white border-2 border-violet-400/50 rounded-r-3xl rounded-bl-3xl"
                  : "bg-violet-200 border-2 border-violet-400/50 rounded-l-3xl rounded-tr-3xl"
              } relative`}
              style={{
                wordWrap: "break-word",
              }}>
              <div className="mb-2">
                {" "}
                {message.text?.split(" ").map((word, index) => (
                  <span
                    key={index}
                    className={`cursor-pointer mr-1 ${
                      wordExplanationInfo.messageID === message.id &&
                      wordExplanationInfo.wordIndex === index
                        ? "font-semibold text-violet-500" // or bold and violet: font-semibold text-violet-500
                        : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleWordClick(
                        message.text || "",
                        message.id,
                        index,
                        word
                      );
                    }}>
                    {word}
                  </span>
                ))}
              </div>
              <AudioPlayer blobUrl={message.blobUrl} />
              {/* Dropdown Arrow */}
              <div
                className="absolute top-0 right-0 mt-2 mr-2 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDropdownOpen(
                    message.id,
                    message.text || "no text found"
                  );
                }}>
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
              {/* Word translation dropdown */}
              {wordExplanationInfo.messageID === message.id && (
                <WordDropdown wordExplanation={message.explainedWords || ""} />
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
