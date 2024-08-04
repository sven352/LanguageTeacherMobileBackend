import React, { useEffect, useContext, useRef } from "react";

import ChatNavBar from "./ChatNavBar";
import RecordMessage from "./RecordMessage";
import SuggestionButton from "./SuggestionButton";
import "./Chat.css";
import { UserContext } from "../../context/user";
import { User } from "../../types/UserType";
import MessageList from "./MessageList"; // New component for rendering messages
import SendPromptInput from "./SendPromptInput"; // New component for sending text messages
import { Message } from "../../types/MessageType";
import { Navigate } from "react-router-dom";
import { useChat } from "../../context/chatContext";
import { useChatHandlers } from "../../hooks/useChatHandlers";
import Instructor from "../roleplay/Instructor";
// import { ObjectId } from "BSON";

const ControllerSocket = ({ taskbar = false }: { taskbar: boolean }) => {
  const audioRef = useRef(new Audio());

  const {
    // audioRef,
    messages,
    setMessages,
    messageQueue,
    isProcessingMessage,
    audioQueue,
    setAudioQueue,
    isPlaying,
    setIsPlaying,
    isMuted,
    setIsMuted,
    prompt,
    setPrompt,
    isLoading,
    showSuggestions,
    suggestions,
    setSuggestions,
    redirect,
    setRedirect,
    socket,
    useMic,
    setUseMic,
  } = useChat();
  const {
    handleSendAudio,
    handleSendPrompt,
    handleMessage,
    processMessageQueue,
    handleTranslate,
    handleExplainWord,
    handleSuggestions,
  } = useChatHandlers();
  const iconSize = "32";

  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  useEffect(() => {
    // play silent audio to initialize audio context
    const silentAudioDataURL =
      "data:audio/mp3;base64,UklGRjoAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YRYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const silentAudio = new Audio(silentAudioDataURL);
    silentAudio.play().then(() => {});
  }, [messages]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      processMessageQueue();
    }, 250); //
    return () => clearInterval(intervalId);
  }, [messageQueue, isProcessingMessage]);

  useEffect(() => {
    const audioElement = audioRef.current;
    const playNextAudioChunk = () => {
      if (audioQueue.length > 0 && !isPlaying) {
        setIsPlaying(true);
        const nextAudioChunk = audioQueue[0];
        if (!nextAudioChunk) {
          setIsPlaying(false);
          return; // Exit the function if the next chunk is not valid
        }
        const audioUrl = URL.createObjectURL(nextAudioChunk);
        audioElement.src = audioUrl;
        audioElement.preload = "auto";

        const onAudioLoaded = () => {
          audioElement.volume = 1.0; // Ensure the volume is at maximum
          audioElement
            .play()
            .then(() => {
              setAudioQueue((prevQueue) => prevQueue.slice(1));
            })
            .catch((error) => {
              console.error("Error playing audio:", error);
              setIsPlaying(false);
              setAudioQueue([]);
            });

          audioElement.onended = () => {
            setIsPlaying(false);
            URL.revokeObjectURL(audioUrl);
          };

          audioElement.removeEventListener("canplaythrough", onAudioLoaded);
        };

        if (audioElement.readyState >= 4) {
          // Ready to play
          onAudioLoaded();
        } else {
          audioElement.addEventListener("canplaythrough", onAudioLoaded);
        }
      }
    };

    playNextAudioChunk();
  }, [audioQueue, isPlaying]);

  useEffect(() => {
    if (socket) {
      // Listen for new messages from the server
      socket.on("message", async (newMessage: Message) => {
        console.log(
          "received message Event",
          newMessage.messageId,
          newMessage.text
        );
        handleMessage(newMessage);
      });

      socket.on("translated", (data: { messageId: string; text: string }) => {
        console.log("translated message", data);
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg.messageId === data.messageId
              ? { ...msg, translatedText: data.text }
              : msg
          )
        );
      });
      socket.on(
        "wordExplained",
        (data: {
          messageId: string;
          displayText: string;
          explainedWord: string;
        }) => {
          console.log("word explained", data);
          setMessages((prevMessages) =>
            prevMessages.map((msg) =>
              msg.messageId === data.messageId
                ? {
                    ...msg,
                    explainedWords: [
                      ...(msg.explainedWords || []),
                      data.explainedWord,
                    ],
                    wordExplanations: [
                      ...(msg.wordExplanations || []),
                      data.displayText,
                    ],
                  }
                : msg
            )
          );
        }
      );
      socket.on("suggestions", (data: { suggestions: string }) => {
        const suggestionsList = data.suggestions
          .split("###")
          .filter((suggestion: string) => suggestion !== "");
        setSuggestions(suggestionsList);
      });

      // socket.on("userMessage", (newMessage: Message) => {
      //   setMessages((prev) => [...prev, newMessage]);
      // });
      // Listen for unauthorized events from the server (sent if token could not be verified. E.g if token has expired)
      socket.on("unauthorized", () => {
        setRedirect(true);
      });
      socket.on("connect", () => {
        console.log("Connected to server", socket.id);
      });

      socket.on("error", (err: Error) => {
        console.log("Socket error:", err);
      });
      // Listen for disconnects. This runs when the server goes down
      socket.on("disconnect", () => {
        console.warn("Disconnected from server");
      });
    }
    return () => {
      // Clean up listeners. This runs when the component unmounts
      socket?.off("message");
    };
  }, [socket]);

  if (redirect) {
    return <Navigate to="/login" />;
  }

  // create two columns
  return (
    <div className="chat-container">
      {/* <Sidebar /> */}
      <ChatNavBar
        setMessages={setMessages}
        setIsMuted={setIsMuted}
        isMuted={isMuted}
        token={token}
        socket={socket}
      />
      <div className="chat-content">
        <MessageList
          messages={messages}
          isLoading={isLoading}
          onTranslate={handleTranslate}
          onExplainWord={handleExplainWord}
        />
      </div>
      {/* <div className="flex grow flex-col w-full h-full"/> */}
      <div>
        {showSuggestions && (
          <div className="flex flex-row m-2">
            {suggestions.map((suggestion, index) => (
              <div
                key={index}
                className="suggestion"
                onClick={() => {
                  setPrompt(
                    suggestion.trim().split("\n")[0].replace("Suggestion: ", "")
                  );
                  setUseMic(false);
                }}>
                {suggestion.split("\n").map((line, index) => {
                  console.log(line, index);
                  if (line.includes("Suggestion: ")) {
                    return (
                      <div key={index}>{line.replace("Suggestion: ", "")}</div>
                    );
                  } else {
                    return (
                      <div key={index} className="italic">
                        {line.replace("Translation: ", "")}
                      </div>
                    );
                  }
                })}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col w-full">{taskbar && <Instructor />}</div>
      <div
        className={`${
          useMic ? "audio-input-container" : "text-input-container"
        }`}>
        {useMic ? (
          <div className="audio-input-container">
            <SuggestionButton
              useMic={useMic}
              showSuggestions={showSuggestions}
              handleSuggestions={handleSuggestions}
            />
            <RecordMessage handleStopRecording={handleSendAudio} />
            <button className="keyboard-icon" onClick={() => setUseMic(false)}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width={iconSize}
                height={iconSize}
                fill="currentColor"
                viewBox="0 0 16 16">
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

      {/* <div className="mt-auto">
            <SendPromptInput
              prompt={prompt}
              setPrompt={setPrompt}
              handleSendPrompt={handleSendPrompt}
              handleKeyPress={handleKeyPress}
            />
          </div> */}
      {/* </div> */}
    </div>
  );
};

export default ControllerSocket;
