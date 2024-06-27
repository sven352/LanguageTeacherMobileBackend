import "./WordMatching.css";
import React, { useState, useEffect, useContext, useRef } from "react";
import BasicNavBar from "../BasicNavbar";
import { Message } from "../../types/MessageType";
import { Navigate } from "react-router-dom";
import { useChat } from "../../context/chatContext";
import { useChatHandlers } from "../../hooks/useChatHandlers";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import { AppSettingsContext } from "../../context/settings";
import AudioPlayer from "../chat/AudioPlayer"; // Import the AudioPlayer component

const WordMatching = () => {
  const { setMessages, isMuted, setIsMuted, redirect, setRedirect, socket } =
    useChat();
  const { handleRequestVocabulary } = useChatHandlers();

  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as {
    uiLanguage: string;
    studyLanguage: string;
  };

  const [isModalOpen, setIsModalOpen] = useState(true);
  const audioRef = useRef(new Audio());
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const token = currentUser ? currentUser.accessToken : null;
  const [vocabulary, setVocabulary] = useState<any[]>([]);
  const [selectedAudioIndex, setSelectedAudioIndex] = useState<number | null>(
    null
  );
  const [selectedWordIndex, setSelectedWordIndex] = useState<number | null>(
    null
  );
  const [matchedIndexes, setMatchedIndexes] = useState<number[]>([]);
  const [currentBatchIndex, setCurrentBatchIndex] = useState<number>(0);
  const batchSize = 3;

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

  const handleAudioClick = (index: number, audioData: string) => {
    setSelectedAudioIndex(index);
    setSelectedWordIndex(null); // Reset selected word when a new audio is selected
    audioRef.current.src = `data:audio/wav;base64,${audioData}`;
    audioRef.current
      .play()
      .catch((err) => console.error("Audio playback failed", err));
  };

  const handleWordClick = (index: number) => {
    setSelectedWordIndex(index);
    if (
      selectedAudioIndex !== null &&
      vocabulary[selectedAudioIndex].german === vocabulary[index].german
    ) {
      // Correct match
      console.log("Correct match");
      const matchedPairIndex = selectedAudioIndex;

      const newMatchedIndexes = [...matchedIndexes, matchedPairIndex];

      setTimeout(() => {
        setMatchedIndexes(newMatchedIndexes);
        setSelectedAudioIndex(null);
        setSelectedWordIndex(null);

        // Check if all pairs in the current batch are matched
        const batchStartIndex = currentBatchIndex * batchSize;
        const batchEndIndex = batchStartIndex + batchSize;
        const currentBatch = vocabulary.slice(batchStartIndex, batchEndIndex);
        const allMatched = currentBatch.every((_, i) =>
          newMatchedIndexes.includes(batchStartIndex + i)
        );

        if (allMatched) {
          // Move to the next batch
          setCurrentBatchIndex((prev) => prev + 1);
        }
      }, 400);
    }
  };

  const StartPractice = () => {
    handleRequestVocabulary(uiLanguage, studyLanguage);
    setIsModalOpen(false);
  };

  const getCurrentBatch = () => {
    const batchStartIndex = currentBatchIndex * batchSize;
    const batchEndIndex = batchStartIndex + batchSize;
    return vocabulary.slice(batchStartIndex, batchEndIndex);
  };

  return (
    <div className="chat-container">
      <BasicNavBar setIsMuted={setIsMuted} isMuted={isMuted} />
      <div className="chat-content">
        <div className="matching-game-container">
          {getCurrentBatch().map((item, index) => (
            <div
              key={index}
              className={`matching-row ${
                matchedIndexes.includes(index + currentBatchIndex * batchSize)
                  ? "faded"
                  : ""
              }`}
            >
              <div
                className={`audio-box ${
                  selectedAudioIndex === index + currentBatchIndex * batchSize
                    ? "selected"
                    : ""
                } ${
                  matchedIndexes.includes(index + currentBatchIndex * batchSize)
                    ? "correct"
                    : ""
                } ${
                  selectedAudioIndex ===
                    index + currentBatchIndex * batchSize &&
                  selectedWordIndex === index + currentBatchIndex * batchSize
                    ? "matched"
                    : ""
                }`}
                onClick={() =>
                  handleAudioClick(
                    index + currentBatchIndex * batchSize,
                    item.audioData
                  )
                }
              >
                <AudioPlayer
                  blobUrl={`data:audio/wav;base64,${item.audioData}`}
                />
              </div>
              <div
                className={`word-box ${
                  selectedWordIndex === index + currentBatchIndex * batchSize
                    ? "selected"
                    : ""
                } ${
                  matchedIndexes.includes(index + currentBatchIndex * batchSize)
                    ? "correct"
                    : ""
                } ${
                  selectedAudioIndex ===
                    index + currentBatchIndex * batchSize &&
                  selectedWordIndex === index + currentBatchIndex * batchSize
                    ? "matched"
                    : ""
                }`}
                onClick={() =>
                  handleWordClick(index + currentBatchIndex * batchSize)
                }
              >
                {item[uiLanguage].word}
              </div>
            </div>
          ))}
        </div>
        {isModalOpen && (
          <StartModal onStart={StartPractice} onClose={closeModal} />
        )}
      </div>
    </div>
  );
};

export default WordMatching;
