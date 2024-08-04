import { useContext } from "react";
// import { ObjectId } from "BSON";
import generateObjectID from "../utils/objectIdUtils";

import { useChat } from "../context/chatContext";
import { Message } from "../types/MessageType";
import {
  convertBlobToArrayBuffer,
  concatenateWavBuffers,
} from "../utils/audioUtils";
import Vocabulary from "../pages/Vocabulary";

export const useChatHandlers = () => {
  const {
    messages,
    setMessages,
    prompt,
    setPrompt,
    isLoading,
    setIsLoading,
    showSuggestions,
    setShowSuggestions,
    suggestions,
    setSuggestions,
    messageQueue,
    setMessageQueue,
    isProcessingMessage,
    setIsProcessingMessage,
    setAudioQueue,
    socket,
  } = useChat();

  const handleSendAudio = async (blobUrl: string) => {
    try {
      setIsLoading(true);
      const messageId = generateObjectID();
      const userMessage: Message = {
        messageId: messageId,
        sender: "user",
        blobUrl,
        text: "",
        arrayBuffer: new ArrayBuffer(0),
      };
      setMessages((prev: Message[]) => [...prev, userMessage]);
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
      setShowSuggestions(false);
      setSuggestions([]);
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
      const messageId = generateObjectID();
      const userMessage: Message = {
        messageId: messageId,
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
      socket.emit("textMessage", { text: prompt });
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
    console.log(
      "message added to queue",
      newMessage.messageId,
      newMessage.text
    );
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
      currentMessage.messageId,
      currentMessage.text
    );

    // First, handle the asynchronous part outside of setMessages
    let completeAudioArrayBuffer: ArrayBuffer;
    let blobUrl: string;

    const existingMessageIndex = messages.findIndex(
      (message) => message.messageId === currentMessage.messageId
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
    console.log(
      "message processed",
      currentMessage.messageId,
      currentMessage.text
    );
    // Remove the message from the queue and set isProcessingMessage to false
    setMessageQueue((prevQueue) => prevQueue.slice(1));
    setIsProcessingMessage(false);
  };

  const handleTranslate = (messageId: string, text: string) => {
    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }
    socket.emit("translateMessage", { text, messageId });
  };

  const handleExplainWord = (
    message: string,
    word: string,
    messageId: string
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
  };

  //// BACKEND SOCKET HANDLERS
  // socket.on("getVocabulary", async () => {
  //   const vocabularyService = new VocabularyService();
  //   const vocabulary = await vocabularyService.readVocabularyFromFile(
  //     socket.uiLanguage,
  //     socket.studyLanguage
  //   );
  //   socket.emit("vocabulary", { vocabulary: vocabulary });
  // });

  // We need to send the uiLanguage and studyLanguage language to the server
  const handleRequestVocabulary = async (
    uiLanguage: string,
    studyLanguage: string
  ) => {
    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }
    socket.emit("requestVocabulary", { uiLanguage, studyLanguage });
  };

  const handleSendVocabularyAudio = async (blobUrl: string) => {
    const vocAudioID = Date.now();
    // get wav file from blobUrl
    const audioBlob = await fetch(blobUrl).then((res) => res.blob()); // Convert blobUrl to blob
    const arrayBuffer = await audioBlob.arrayBuffer(); // Convert blob to arrayBuffer

    if (!socket) {
      console.log("No socket connection available");
      throw new Error("No socket connection available");
    }

    const VocabularyAudioMessage = {
      vocAudioID: vocAudioID,
      audioData: arrayBuffer,
    };

    socket.emit("vocabularyAudio", VocabularyAudioMessage);
  };

  return {
    handleRequestVocabulary,
    handleSendVocabularyAudio,
    handleSendAudio,
    handleSendPrompt,
    handleMessage,
    processMessageQueue,
    handleTranslate,
    handleExplainWord,
    handleSuggestions,
  };
};
