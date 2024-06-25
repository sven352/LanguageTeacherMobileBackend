import "./SpokenRepetition.css";
import React, { useState, useEffect, useContext, useRef } from "react";
import BasicNavBar from "../BasicNavbar";

import RecordMessage from "../chat/RecordMessage";
import SendPromptInput from "../chat/SendPromptInput";
import { Message } from "../../types/MessageType";
import { Navigate } from "react-router-dom";
import { useChat } from "../../context/chatContext";
import { useChatHandlers } from "../../hooks/useChatHandlers";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import { AppSettingsContext } from "../../context/settings";
import AudioPlayer from "../chat/AudioPlayer"; // Import the AudioPlayer component

const SpokenRepetition = () => {
  const {
    setMessages,
    isMuted,
    setIsMuted,
    prompt,
    setPrompt,
    showSuggestions,
    redirect,
    setRedirect,
    socket,
    useMic,
    setUseMic,
  } = useChat();
  const {
    handleRequestVocabulary,
    handleSendVocabularyAudio,
    handleSendPrompt,
    handleSuggestions,
  } = useChatHandlers();

  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as {
    uiLanguage: string;
    studyLanguage: string;
  };

  const [isModalOpen, setIsModalOpen] = useState(true);
  const audioRef = useRef(new Audio());
  const iconSize = "32";
  const [currentTranscript, setCurrentTranscript] = useState<string>("");
  const [vocabulary, setVocabulary] = useState<any>([]);
  const [currentWord, setCurrentWord] = useState<any>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState<number>(0);
  const [correction, setCorrection] = useState<string>("");
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const token = currentUser ? currentUser.accessToken : null;
  const [highlight, setHighlight] = useState(false);
  const [playSound, setPlaySound] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string>(""); // State variable for the audio URL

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
    return <Navigate to="/login" />;
  }

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // SOCKET EVENT LISTENERS
  useEffect(() => {
    if (socket) {
      socket.on("message", async (newMessage: Message) => {
        // console.log("received message Event", newMessage.id, newMessage.text);
        if (newMessage.text) {
          setCurrentTranscript(newMessage.text);
        }
        if (newMessage.blobUrl) {
          console.log("received blobUrl", newMessage.blobUrl);
          setMessages((prev) => [...prev, newMessage]);
        }
      });

      socket.on("vocabulary", async (data: any) => {
        console.log("data.vocabulary", data.vocabulary);
        setVocabulary(data.vocabulary);
        setCurrentWord(data.vocabulary[0]);
        setAudioUrl(`data:audio/wav;base64,${data.vocabulary[0].audioData}`); // Set the initial audio URL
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

  useEffect(() => {
    compareSpokenWord();
  }, [vocabulary, currentTranscript]);

  useEffect(() => {
    if (playSound) {
      audioRef.current.src = "/new-notification-7-210334.mp3"; // Adjust path as necessary
      audioRef.current
        .play()
        .catch((err) => console.error("Sound playback failed", err));
    }
  }, [playSound]);

  useEffect(() => {
    if (audioUrl && audioRef.current) {
      audioRef.current.src = audioUrl;
      audioRef.current
        .play()
        .catch((err) => console.error("Audio playback failed", err));
    }
  }, [audioUrl]);

  const compareSpokenWord = () => {
    if (!currentWord || !currentTranscript) return;

    const cleanTranscript = currentTranscript
      .replace(/[^\w\s]/g, "")
      .replace(/["]+/g, "")
      .trim()
      .toLowerCase();
    const cleanFrenchWord = currentWord.french
      .replace(/[^\w\s]/g, "")
      .replace(/["]+/g, "")
      .trim()
      .toLowerCase();

    if (cleanTranscript === cleanFrenchWord) {
      setHighlight(true);
      setPlaySound(true);

      setTimeout(() => {
        setCurrentWordIndex((prevIndex) => {
          const newIndex = prevIndex + 1;
          if (newIndex >= vocabulary.length) {
            setIsFinished(true);
            return prevIndex;
          }
          setCurrentWord(vocabulary[newIndex]);
          setAudioUrl(
            `data:audio/wav;base64,${vocabulary[newIndex].audioData}`
          ); // Update audio URL for the new word
          return newIndex;
        });
        setCurrentTranscript("");
        setCorrection("correct");
        setHighlight(false);
        setPlaySound(false);
      }, 1000);
    } else {
      setCorrection("incorrect");
      console.log("Incorrect!");
    }
  };

  if (redirect) {
    return <Navigate to="/login" />;
  }

  const StartPractice = () => {
    handleRequestVocabulary(uiLanguage, studyLanguage);
    setIsModalOpen(false);
  };

  return (
    <div className="chat-container">
      <BasicNavBar setIsMuted={setIsMuted} isMuted={isMuted} />
      <div className="chat-content">
        {isFinished ? (
          <div className="finish-box">
            <h2>Congratulations! You've finished your vocabulary practice.</h2>
          </div>
        ) : (
          //   <div
          //   className={`message-actions-container ${
          //     message.sender === "bot" ? "bot-message" : "user-message"
          //   } relative`}
          // >
          // use the bot-message class
          <div className={`word-container ${highlight ? "highlight" : ""}`}>
            <div className="french-word">{currentWord.french}</div>
            <div className="german-word">{currentWord.german}</div>
            {/* Audio Player */}
            {/* if blob url */}
            {audioUrl && (
              <div className="audio-button">
                <AudioPlayer blobUrl={audioUrl} />
              </div>
            )}
          </div>
        )}

        {currentTranscript && (
          <div className="spoken-word">
            <div className="word-box">
              <div className={`word-container ${highlight ? "highlight" : ""}`}>
                <div className="french-word">{currentTranscript}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        {isModalOpen && (
          <StartModal onStart={StartPractice} onClose={closeModal} />
        )}
      </div>

      <div
        className={`${
          useMic ? "audio-input-container" : "text-input-container"
        }`}
      >
        {useMic ? (
          <div>
            <RecordMessage handleStopRecording={handleSendVocabularyAudio} />
            <button className="keyboard-icon" onClick={() => setUseMic(false)}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width={iconSize}
                height={iconSize}
                fill="currentColor"
                viewBox="0 0 16 16"
              >
                <path d="M14 5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM2 4a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
                <path d="M13 10.25a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm0-2a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm-5 0A.25.25 0 0 1 8.25 8h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 8 8.75zm2 0a.25.25 0 0 1 .25-.25h1.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-1.5a.25.25 0 0 1-.25-.25zm1 2a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm-5-2A.25.25 0 0 1 6.25 8h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 6 8.75zm-2 0A.25.25 0 0 1 4.25 8h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 4 8.75zm-2 0A.25.25 0 0 1 2.25 8h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 2 8.75zm11-2a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm-2 0a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm-2 0A.25.25 0 0 1 9.25 6h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 9 6.75zm-2 0A.25.25 0 0 1 7.25 6h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 7 6.75zm-2 0A.25.25 0 0 1 5.25 6h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5A.25.25 0 0 1 5 6.75zm-3 0A.25.25 0 0 1 2.25 6h1.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-1.5A.25.25 0 0 1 2 6.75zm0 4a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25zm2 0a.25.25 0 0 1 .25-.25h5.5a.25.25 0 0 1 .25.25v.5a.25.25 0 0 1-.25.25h-5.5a.25.25 0 0 1-.25-.25z" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="flex items-center w-full">
            <SendPromptInput
              prompt={prompt}
              setPrompt={setPrompt}
              handleSendPrompt={handleSendPrompt}
              handleMicClick={() => setUseMic(true)}
              useMic={useMic}
              showSuggestions={showSuggestions}
              handleSuggestions={handleSuggestions}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default SpokenRepetition;
