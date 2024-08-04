import React, { useState, useContext, useEffect } from "react";
import { UserContext } from "../../context/user";
import { AppSettingsContext } from "../../context/settings";
import { User } from "../../types/UserType";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../../types/MessageType";
import "./Chat.css";
// import { ObjectId } from "BSON";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  onTranslate: (messageId: string, text: string) => void;
  onExplainWord: (message: string, word: string, messageId: string) => void;
}

interface WordExplanationInfo {
  messageID: string | null;
  wordIndex: number | null;
}

const MessageList: React.FC<MessageListProps> = ({
  messages,
  isLoading,
  onTranslate,
  onExplainWord,
}) => {
  // State to track which message's dropdown is open
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [wordExplanations, setWordExplanations] = useState<string | null>(null);
  const [explainedWord, setExplainedWord] = useState<string>(""); // [1
  const [wordExplanationInfo, setWordExplanationInfo] =
    useState<WordExplanationInfo>({
      messageID: null,
      wordIndex: null,
    });

  const handleWordClick = (
    message: string,
    messageId: string,
    wordIndex: number,
    word: string
  ) => {
    setOpenDropdownId(null); // Close the message translation dropdown
    // check if word has already been explained
    if (
      !messages
        .find((msg) => msg.messageId === messageId)
        ?.explainedWords?.includes(word)
    ) {
      onExplainWord(message, word, messageId); // Call translation API or function for the word
    }
    setWordExplanationInfo({
      messageID: messageId,
      wordIndex: wordIndex,
    });
    setExplainedWord(word);
  };

  const handleDropdownOpen = (messageId: string, text: string) => {
    toggleDropdown(messageId);
    if (!messages.find((msg) => msg.messageId === messageId)?.translatedText) {
      onTranslate(messageId, text);
    }
  };
  // Function to toggle dropdown visibility for a specific message
  const toggleDropdown = (messageId: string) => {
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
    <div className="translation-modal">{translation}</div>
  );
  const WordDropdown = ({
    wordExplanations,
    explainedWords,
  }: {
    wordExplanations: string[];
    explainedWords: string[];
  }) => {
    // get index of explainedWord in explainedWords
    const index = explainedWords.indexOf(explainedWord);
    const explaination = wordExplanations[index];

    if (!explaination) {
      // loading circle
      return (
        <div className="word-Modal flex-start">
          <div className="animate-pulse">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              fill="rgba(91, 33, 182, 1)"
              viewBox="0 0 16 16">
              <path d="M7.657 6.247c.11-.33.576-.33.686 0l.645 1.937a2.89 2.89 0 0 0 1.829 1.828l1.936.645c.33.11.33.576 0 .686l-1.937.645a2.89 2.89 0 0 0-1.828 1.829l-.645 1.936a.361.361 0 0 1-.686 0l-.645-1.937a2.89 2.89 0 0 0-1.828-1.828l-1.937-.645a.361.361 0 0 1 0-.686l1.937-.645a2.89 2.89 0 0 0 1.828-1.828zM3.794 1.148a.217.217 0 0 1 .412 0l.387 1.162c.173.518.579.924 1.097 1.097l1.162.387a.217.217 0 0 1 0 .412l-1.162.387A1.73 1.73 0 0 0 4.593 5.69l-.387 1.162a.217.217 0 0 1-.412 0L3.407 5.69A1.73 1.73 0 0 0 2.31 4.593l-1.162-.387a.217.217 0 0 1 0-.412l1.162-.387A1.73 1.73 0 0 0 3.407 2.31zM10.863.099a.145.145 0 0 1 .274 0l.258.774c.115.346.386.617.732.732l.774.258a.145.145 0 0 1 0 .274l-.774.258a1.16 1.16 0 0 0-.732.732l-.258.774a.145.145 0 0 1-.274 0l-.258-.774a1.16 1.16 0 0 0-.732-.732L9.1 2.137a.145.145 0 0 1 0-.274l.774-.258c.346-.115.617-.386.732-.732z" />
            </svg>
          </div>
        </div>
      );
    }
    const lines = explaination.split("\n").map((line, index) => (
      <React.Fragment key={index}>
        {line}
        <br />
      </React.Fragment>
    ));
    // const lines = (
    //   <React.Fragment key={index}>
    //     {explaination}
    //     <br />
    //   </React.Fragment>
    // )

    return <div className="word-Modal">{lines}</div>;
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
          key={message.messageId.toString()}
          className={`message-row-container ${
            message.sender === "bot" ? "justify-start" : "justify-end"
          }`}
          style={{
            position: "relative",
            zIndex:
              openDropdownId === message.messageId
                ? 1000
                : messages.length - index,
          }}>
          <div className="message-container">
            <div
              className={`flex flex-col text-wrap rounded-t-2xl p-2 w-full ${
                message.sender === "bot" ? "bot-message" : "user-message"
              } relative`}>
              {/* clickable message text */}
              <div className="message-text">
                {" "}
                {message.text?.split(" ").map((word, index) => (
                  <span
                    key={index}
                    className={`cursor-pointer mr-1 ${
                      wordExplanationInfo.messageID === message.messageId &&
                      wordExplanationInfo.wordIndex === index
                        ? "font-semibold text-violet-500" // or bold and violet: font-semibold text-violet-500
                        : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleWordClick(
                        message.text || "",
                        message.messageId,
                        index,
                        word
                      );
                    }}>
                    {word}
                  </span>
                ))}
              </div>
            </div>
            {/* Dropdown for the specific message */}
            {openDropdownId === message.messageId && (
              <Dropdown translation={message.translatedText || ""} />
            )}
            {/* Word translation dropdown */}
            {wordExplanationInfo.messageID === message.messageId && (
              <WordDropdown
                wordExplanations={message.wordExplanations || []}
                explainedWords={message.explainedWords || []}
              />
            )}
            <div
              className={`message-actions-container ${
                message.sender === "bot" ? "bot-message" : "user-message"
              } relative`}>
              {/* Audio Player */}
              {/* if blob url */}
              {message.blobUrl && (
                <div className="audio-button">
                  <AudioPlayer blobUrl={message.blobUrl} />
                </div>
              )}
              <div className="flex-grow"></div>
              {/* Dropdown Arrow */}
              <div
                // className="absolute bottom-2 right-2 mt-2 mr-2 cursor-pointer"
                className={`translate-button ${
                  openDropdownId !== null &&
                  message.messageId === openDropdownId
                    ? "tl-bt-active"
                    : ""
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDropdownOpen(
                    message.messageId,
                    message.text || "no text found"
                  );
                }}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                  color={`${
                    openDropdownId !== null &&
                    message.messageId === openDropdownId
                      ? "rgba(91, 33, 182, 0.7)"
                      : "rgba(133, 133, 133, 1)"
                  }`}>
                  <path d="M4.545 6.714 4.11 8H3l1.862-5h1.284L8 8H6.833l-.435-1.286zm1.634-.736L5.5 3.956h-.049l-.679 2.022z" />
                  <path d="M0 2a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v3h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-3H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zm7.138 9.995q.289.451.63.846c-.748.575-1.673 1.001-2.768 1.292.178.217.451.635.555.867 1.125-.359 2.08-.844 2.886-1.494.777.665 1.739 1.165 2.93 1.472.133-.254.414-.673.629-.89-1.125-.253-2.057-.694-2.82-1.284.681-.747 1.222-1.651 1.621-2.757H14V8h-3v1.047h.765c-.318.844-.74 1.546-1.272 2.13a6 6 0 0 1-.415-.492 2 2 0 0 1-.94.31" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      ))}
      {/* Rest of your component */}
      <div className="h-20 min-h-20" />
    </div>
  );
};

export default MessageList;
