import { useState, useEffect, useContext, useRef } from "react";

import ChatNavBar from "./ChatNavBar";
import RecordMessage from "./RecordMessage";
import SuggestionButton from "./SuggestionButton";
import "./Chat.css";
import {
  convertBlobToArrayBuffer,
  concatenateWavBuffers,
} from "../../utils/audioUtils";

import { UserContext } from "../../context/user";
import { AppSettingsContext } from "../../context/settings";
import { User } from "../../types/UserType";
import MessageList from "./MessageList"; // New component for rendering messages
import SendPromptInput from "./SendPromptInput"; // New component for sending text messages
import useSocket from "../../hooks/useSocket"; // Custom hook for Socket.IO
import { Message } from "../../types/MessageType";
import { Navigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import { REST_URL } from "../../config";
import RecordIcon from "./RecordIcon";

const ControllerSocket = () => {
  // initialize messages with empty array
  const [messages, setMessages] = useState<Message[]>([]);

  const [messageQueue, setMessageQueue] = useState<Message[]>([]); // Queue to hold messages from server
  const [isProcessingMessage, setIsProcessingMessage] = useState(false); // Flag to indicate if a message is currently being processed

  const [audioQueue, setAudioQueue] = useState<Blob[]>([]); // Queue to store audio chunks
  const [isPlaying, setIsPlaying] = useState(false); // State to track if audio is currently playing
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef(new Audio());

  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [redirect, setRedirect] = useState(false);
  const [useMic, setUseMic] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // check if user is logged in
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as { uiLanguage: string, studyLanguage: string };

  const iconSize = "32";
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }

  // const socket = useSocket("http://localhost:8000", token); // Custom hook for socket connection
  console.log("usesocket studylanguage", studyLanguage, "uilanguage", uiLanguage)
  const socket = useSocket(`${REST_URL}`, token);
  if (socket?.disconnected) {
    console.log("Socket disconnected, attempting to reconnect");
    socket.connect();
    socket.emit("startSession", { studyLanguage, uiLanguage });
  }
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
        arrayBuffer: new ArrayBuffer(0),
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
        arrayBuffer: new ArrayBuffer(0),
      };
      setMessages((prev) => [...prev, userMessage]);

      if (!socket) {
        console.log("No socket connection available");
        throw new Error("No socket connection available");
      }
      socket.emit("textMessage", { text: prompt, messageId });
      setPrompt("");
      setShowSuggestions(false);
      setSuggestions([]);
    } catch (error) {
      console.log("Error sending prompt:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMessage = (newMessage: Message) => {
    // add the new message to the queue
    setMessageQueue((prevQueue) => [...prevQueue, newMessage]);
    console.log("message added to queue", newMessage.id, newMessage.text);
  };

  // TODO: sometimes very firs bot message is merged into user message
  // TODO: url reloaded, for every sentences. Should only be done at the end.
  const processMessageQueue = async () => {
    if (isProcessingMessage || messageQueue.length === 0) {
      return;
    }
    setIsProcessingMessage(true);
    const currentMessage = messageQueue[0];
    console.log(
      "process message from queue",
      currentMessage.id,
      currentMessage.text
    );

    // First, handle the asynchronous part outside of setMessages
    let completeAudioArrayBuffer: ArrayBuffer;
    let blobUrl: string;

    const existingMessageIndex = messages.findIndex(
      (message) => message.id === currentMessage.id
    );

    console.log("Existing Message Index:", existingMessageIndex);
    if (
      currentMessage.arrayBuffer?.byteLength > 0 &&
      currentMessage.sender === "bot"
    ) {
      setAudioQueue((prevQueue) => [
        ...prevQueue,
        new Blob([currentMessage.arrayBuffer]),
      ]);
    }
    if (existingMessageIndex !== -1) {
      const oldMessage = messages[existingMessageIndex];
      // for bot messages, concatenate the audio buffers and update the blobUrl
      if (currentMessage.sender === "bot") {
        const completeAudio = concatenateWavBuffers(
          oldMessage.arrayBuffer,
          currentMessage.arrayBuffer
        );

        const completeAudioBlob = new Blob([completeAudio], {
          type: "audio/wav",
        });
        completeAudioArrayBuffer = await convertBlobToArrayBuffer(
          completeAudioBlob
        );
        blobUrl = URL.createObjectURL(completeAudioBlob);
      }
      // }
    } else {
      // for new message box, create a new blobUrl
      const newMessageBlob = new Blob([currentMessage.arrayBuffer], {
        type: "audio/wav",
      });
      blobUrl = URL.createObjectURL(newMessageBlob);
    }

    // Then, update the state
    setMessages((prevMessages) => {
      if (existingMessageIndex !== -1) {
        // Update existing message
        return prevMessages.map((message, index) =>
          index === existingMessageIndex
            ? {
                ...message,
                text: (message.text ?? "") + currentMessage.text, // Append the text
                arrayBuffer:
                  currentMessage.sender !== "user"
                    ? completeAudioArrayBuffer
                    : message.arrayBuffer,
                blobUrl:
                  currentMessage.sender !== "user" ? blobUrl : message.blobUrl,
              }
            : message
        );
      } else {
        // New message box to the list
        blobUrl = currentMessage.sender === "user" ? "" : blobUrl;
        return [
          ...prevMessages,
          {
            ...currentMessage,
            blobUrl: blobUrl,
          },
        ];
      }
    });
    console.log("message processed", currentMessage.id, currentMessage.text);
    // Remove the message from the queue and set isProcessingMessage to false
    setMessageQueue((prevQueue) => prevQueue.slice(1));
    setIsProcessingMessage(false);
  };

  const handleTranslate = (
    messageId: number,
    text: string,
  ) => {
    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }
    socket.emit("translateMessage", { text, messageId });
  };

  const handleExplainWord = (
    message: string,
    word: string,
    messageId: number,
  ) => {
    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }
    socket.emit("explainWord", { message, word, messageId });
  };

  const handleSuggestions = () => {
    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }    
    if (!showSuggestions) {
      socket.emit("giveSuggestion");
      setSuggestions([]);
    }
    setShowSuggestions(!showSuggestions);
    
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
        console.log("received message Event", newMessage.id, newMessage.text);
        handleMessage(newMessage);
      });

      socket.on("translated", (data: { id: number; text: string }) => {
        console.log("translated message", data);
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg.id === data.id ? { ...msg, translatedText: data.text } : msg
          )
        );
      });
      socket.on("wordExplained",
        (data: { id: number; displayText: string, explainedWord: string }) => {
          console.log("word explained", data);
          setMessages((prevMessages) =>
            prevMessages.map((msg) =>
              msg.id === data.id
                ? { ...msg, 
                  explainedWords: [...(msg.explainedWords || []), data.explainedWord],
                  wordExplanations: [...(msg.wordExplanations || []), data.displayText]
                }
                : msg
            )
          );
        }
      );
      socket.on("suggestions", (data: {suggestions: string }) => {
        const suggestionsList = data.suggestions.split("###").filter((suggestion: string) => suggestion !== "");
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
      <ChatNavBar setMessages={setMessages} setIsMuted={setIsMuted} isMuted={isMuted} token={token} socket={socket}/>
      <div className="chat-content">
        <MessageList
          messages={messages}
          isLoading={isLoading}
          onTranslate={handleTranslate}
          onExplainWord={handleExplainWord}
        />
      </div>
      <div>
        {showSuggestions && (
          <div className="flex flex-row m-2">
            {suggestions.map((suggestion, index) => (
              <div key={index} className="suggestion" onClick={()=>{setPrompt(suggestion.trim().split("\n")[0].replace("Suggestion: ", "")); setUseMic(false)}}>{
                suggestion.split("\n").map((line, index) => {
                  console.log(line, index)
                  if (line.includes("Suggestion: ")) {
                    return <div key={index}>{line.replace("Suggestion: ", "")}</div>
                  } else {
                    return <div key={index} className="italic">{line.replace("Translation: ", "")}</div>
                  }
                })
              }</div>
            ))}
          </div>
        )}
      </div>
      <div
        className={`${
          useMic ? "audio-input-container" : "text-input-container"
        }`}
      >
        {useMic ? (
          <div>
            <SuggestionButton useMic={useMic} showSuggestions={showSuggestions} handleSuggestions={handleSuggestions} />
            <RecordMessage handleStopRecording={handleSendAudio} />
            <button className="keyboard-icon" onClick={() => setUseMic(false)
              }>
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
