import "./ClozeGame.css";
import React, { useState, useEffect, useContext } from "react";
import BasicNavBar from "../BasicNavbar";
import { Navigate } from "react-router-dom";
import { useChat } from "../../context/chatContext";
import { useChatHandlers } from "../../hooks/useChatHandlers";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import { AppSettingsContext } from "../../context/settings";
import { Message } from "../../types/MessageType";

const ClozeGame = () => {
  const { setMessages, isMuted, setIsMuted, redirect, setRedirect, socket } =
    useChat();
  const { handleRequestVocabulary } = useChatHandlers();

  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as {
    uiLanguage: string;
    studyLanguage: string;
  };

  const [isModalOpen, setIsModalOpen] = useState(true);
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const token = currentUser ? currentUser.accessToken : null;
  const [vocabulary, setVocabulary] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  if (socket?.disconnected) {
    console.log("Socket disconnected, attempting to reconnect");
    socket.connect();
    socket.emit("startSession", { studyLanguage, uiLanguage });
  }

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const StartModal = ({
    onClose,
    onStart,
  }: {
    onClose: () => void;
    onStart: () => void;
  }) => {
    return (
      <div className="modal-overlay">
        <div className="modal-box">
          <div className="modal-content">
            <h2>Welcome to Vocabulary Practice!</h2>
            <button className="vocab-modal-button" onClick={onStart}>
              Start Practice
            </button>
            <button onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  };

  if (!token) {
    console.log("No token available, cannot establish connection");
    return;
  }

  useEffect(() => {
    if (socket) {
      socket.on("message", async (newMessage: Message) => {
        if (newMessage.blobUrl) {
          console.log("received blobUrl", newMessage.blobUrl);
          setMessages((prev) => [...prev, newMessage]);
        }
      });

      socket.on("vocabulary", async (data: any) => {
        console.log("data.vocabulary", data.vocabulary);
        setVocabulary(data.vocabulary);
      });

      socket.on("unauthorized", () => {
        setRedirect(true);
      });
      socket.on("connect", () => {
        console.log("Connected to server", socket.id);
      });

      socket.on("error", (err: Error) => {
        console.log("Socket error:", err);
      });
      socket.on("disconnect", () => {
        console.warn("Disconnected from server");
      });
    }
    return () => {
      socket?.off("message");
    };
  }, [socket]);

  const handleChoiceClick = (choice: string) => {
    setSelectedChoice(choice);
    const currentEntry = vocabulary[currentIndex];
    const correctAnswer = currentEntry[studyLanguage].answer;

    if (choice === correctAnswer) {
      setIsCorrect(true);
      setTimeout(() => {
        setCurrentIndex((prev) => prev + 1);
        setSelectedChoice(null);
        setIsCorrect(null);
      }, 1000);
    } else {
      setIsCorrect(false);
      setTimeout(() => {
        setSelectedChoice(null);
        setIsCorrect(null);
      }, 1000);
    }
  };

  const startPractice = () => {
    if (socket) {
      handleRequestVocabulary(uiLanguage, studyLanguage);
      setIsModalOpen(false);
    }
  };

  useEffect(() => {
    startPractice();
  }, [uiLanguage, studyLanguage]);

  if (redirect) {
    return <Navigate to="/login" />;
  }

  const StartPractice = () => {
    handleRequestVocabulary(uiLanguage, studyLanguage);
    setIsModalOpen(false);
  };

  const currentEntry = vocabulary[currentIndex];
  const choices = currentEntry ? currentEntry[studyLanguage].choices : [];

  return (
    <div className="chat-container">
      <BasicNavBar setIsMuted={setIsMuted} isMuted={isMuted} />
      <div className="chat-content">
        {currentEntry ? (
          <div className="cloze-container">
            <div className="cloze-sentence">
              {currentEntry[studyLanguage].cloze.replace(
                "___",
                selectedChoice || "___"
              )}
            </div>
            <div className="choices-container">
              {choices.map((choice: any, index: any) => (
                <button
                  key={index}
                  className={`choice-button ${
                    selectedChoice === choice
                      ? isCorrect
                        ? "correct"
                        : "incorrect"
                      : ""
                  }`}
                  onClick={() => handleChoiceClick(choice)}
                  disabled={selectedChoice !== null}
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="finish-box">
            <h2>Congratulations! You've finished your cloze practice.</h2>
          </div>
        )}

        {isModalOpen && (
          <StartModal onStart={StartPractice} onClose={closeModal} />
        )}
      </div>
    </div>
  );
};

export default ClozeGame;
