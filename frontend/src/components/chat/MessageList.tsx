import React, { useState, useContext, useEffect } from "react";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../../types/MessageType";
import "./Chat.css";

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
    <div className="message-list">
      {messages.map((message, index) => (
        <div
          // message component
          key={message.id}
          className={`message-container ${
            message.sender === "bot" ? "justify-start" : "justify-end"
          }`}
          style={{
            position: "relative",
            zIndex:
              openDropdownId === message.id ? 1000 : messages.length - index,
          }}
        >
          <div className="flex flex-col">
            <div
              className={`p-2 flex flex-col ${
                message.sender === "bot" ? "bot-message" : "user-message"

                // ? "bg-white border-2 border-violet-400/50 rounded-r-3xl rounded-bl-3xl"
                // : "bg-violet-200 border-2 border-violet-400/50 rounded-l-3xl rounded-tr-3xl"
              } relative`}
              style={{
                wordWrap: "break-word",
              }}
            >
                {/* clickable message text */}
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
                      }}
                    >
                      {word}
                    </span>
                  ))}
                </div>
                <div className="flex flex-row items-center">
                {/* Audio Player */}
                <AudioPlayer blobUrl={message.blobUrl} />
                {/* Dropdown Arrow */}
                <div
                  // className="absolute bottom-2 right-2 mt-2 mr-2 cursor-pointer"
                  className="p-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDropdownOpen(
                      message.id,
                      message.text || "no text found"
                    );
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                    color="rgba(91, 33, 182, 1)"
                  >
                    <path d="M4.545 6.714 4.11 8H3l1.862-5h1.284L8 8H6.833l-.435-1.286zm1.634-.736L5.5 3.956h-.049l-.679 2.022z" />
                    <path d="M0 2a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v3h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-3H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zm7.138 9.995q.289.451.63.846c-.748.575-1.673 1.001-2.768 1.292.178.217.451.635.555.867 1.125-.359 2.08-.844 2.886-1.494.777.665 1.739 1.165 2.93 1.472.133-.254.414-.673.629-.89-1.125-.253-2.057-.694-2.82-1.284.681-.747 1.222-1.651 1.621-2.757H14V8h-3v1.047h.765c-.318.844-.74 1.546-1.272 2.13a6 6 0 0 1-.415-.492 2 2 0 0 1-.94.31" />
                  </svg>
                </div>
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
