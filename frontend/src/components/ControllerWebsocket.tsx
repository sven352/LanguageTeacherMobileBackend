import { useState, useEffect, useRef } from "react";
import Title from "./Title";
import axios from "axios";
import RecordMessage from "./RecordMessage";
import SendPromptButton from "./SendPromptButton";
import AuthService from "../services/AuthService";

const textEncoder = new TextEncoder();

const ControllerWebsocket = () => {
  const currentUser = AuthService.getCurrentUser();
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.error("No token available, cannot establish WebSocket connection");
    // Optionally, handle the lack of a token here, e.g., redirect to login
    return null;
  }

  type Message = {
    id?: number;
    sender: "user" | "bot";
    blobUrl: string;
    text?: string;
    // isComplete?: boolean;
  };
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [ongoingBotText, setOngoingBotText] = useState("");

  // define isNewMessage
  const [currentResponseId, setCurrentResponseId] = useState(0);
  const [isNewMessage, setIsNewMessage] = useState(false);

  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const audioRef = useRef(new Audio());

  const [audioQueue, setAudioQueue] = useState<Blob[]>([]); // Queue to store audio chunks
  const [isPlaying, setIsPlaying] = useState(false); // State to track if audio is currently playing
  const [concatenatedAudio, setConcatenatedAudio] = useState<Blob[]>([]);

  // use effect to set up websocket
  useEffect(() => {
    console.log("Component mounted, setting up WebSocket");

    // Append the token to the WebSocket URL
    const websocketURL = `ws://localhost:8000/ws/message?token=${encodeURIComponent(
      token
    )}`;
    const websocket = new WebSocket(websocketURL);

    websocket.onopen = () => console.log("WebSocket Connected");
    websocket.onerror = (error) => console.log("WebSocket Error", error);
    websocket.onclose = (event) => console.log("WebSocket Disconnected", event);
    websocket.onmessage = (event) =>
      console.log("WebSocket Message Received", event);

    setWs(websocket);

    return () => {
      console.log("Component will unmount, cleaning up WebSocket");
      if (websocket.readyState === WebSocket.OPEN) {
        console.log("Closing WebSocket");
        websocket.close();
      }
    };
  }, []);

  // some console logs to check the state of the messages
  useEffect(() => {
    console.log("Updated Bot Text: ", ongoingBotText);

    console.log(ongoingBotText);
  }, [ongoingBotText]);

  useEffect(() => {
    console.log("Messages state after update:", messages);
  }, [messages]);

  useEffect(() => {
    if (ws) {
      ws.onerror = (error) => {
        console.error("WebSocket Error:", error);
        setIsLoading(false);
      };

      ws.onclose = (event) => {
        if (event.wasClean) {
          console.info(
            `Connection closed cleanly, code=${event.code}, reason=${event.reason}`
          );
        } else {
          console.warn("Connection died");
        }
        setIsLoading(false);
      };
      //--------------------------------------------------------------------------------------------------------
      let ongoingMessageText = "";
      let completeAudio: Blob[] = [];

      ws.onmessage = async (event) => {
        // check if data is of json type
        if (typeof event.data === "string") {
          try {
            const data = event.data;

            if (event.data.startsWith("JSON:")) {
              const jsonData = JSON.parse(event.data.substring(5)); // Remove the "JSON:" prefix
              console.log("transcribed audio: ", jsonData.content);

              if (jsonData.type === "input_message") {
                console.log("try to update message state....");
                // console.log(
                //   "the current message state, intiated in the handelSendPrompt function",
                //   messages[messages.length - 1].text
                // );
                console.log("-----");

                const existingMessageIndex = messages.findIndex(
                  (message) => message.id === parseInt(jsonData.messageId)
                );
                console.log("existingMessageIndex:", existingMessageIndex);

                setMessages((prevMessages) => {
                  const existingMessageIndex = prevMessages.findIndex(
                    (message) => message.id === parseInt(jsonData.messageId)
                  ); // find the index of the message with the same id as the one in the json data

                  if (existingMessageIndex !== -1) {
                    // if the message exists
                    // Create a new array with all the existing messages
                    const updatedMessages = prevMessages.map(
                      (message, index) => {
                        if (index === existingMessageIndex) {
                          // Create a new object for the updated message
                          return { ...message, text: jsonData.content };
                        }
                        return message;
                      }
                    );

                    console.log(
                      "updatedMessages inside setMessages:",
                      updatedMessages
                    );
                    return updatedMessages;
                  }
                  return prevMessages;
                });
              }
            }

            //--------------------------------------------------------------------------------------------------------
            if (data === "NEW_MESSAGE_START") {
              // If a new message is starting, reset the ongoing text
              ongoingMessageText = "";
              // Set up a new message object with an empty text (this will create the message field for the bot)
              const newMessage: Message = {
                id: messages.length,
                sender: "bot",
                blobUrl: "",
                text: "",
              };
              setMessages((prevMessages) => [...prevMessages, newMessage]);
            } else {
              // set isLoading to false
              setIsLoading(false);
              // Append the data to the ongoing message text
              ongoingMessageText += data;
              // Update the state with the ongoing message text
              setMessages((prevMessages) => {
                const lastBotMessageIndex = prevMessages.length - 1;
                const updatedMessages = [...prevMessages];
                const currentMessage = updatedMessages[lastBotMessageIndex];
                if (currentMessage && currentMessage.sender === "bot") {
                  currentMessage.text = ongoingMessageText; // Replace the text
                }
                return updatedMessages;
              });
            }
            //--------------------------------------------------------------------------------------------------------
          } catch (error) {
            console.error("Failed to parse websocket message:", error);
          }
        } else if (event.data instanceof Blob) {
          const audioChunk = event.data;
          const audioChunkArrayBuffer = await audioChunk.arrayBuffer();
          const audioChunkUint8Array = new Uint8Array(audioChunkArrayBuffer);
          const audioChunkEndMarker = new Uint8Array([0xff, 0xff]);

          // Check if the audio chunk is the end marker
          const isLastChunk = audioChunkUint8Array.every(
            (value, index) => value === audioChunkEndMarker[index]
          );

          if (!isLastChunk) {
            completeAudio.push(audioChunk);
            setAudioQueue((prevQueue) => [...prevQueue, audioChunk]);
          } else {
            const completeAudioBlob = new Blob(completeAudio, {
              type: "audio/mp3",
            }); // Adjust the MIME type based on your audio format
            const completeAudioUrl = URL.createObjectURL(completeAudioBlob);
            setMessages((prevMessages) => {
              const updatedMessages = prevMessages.map((message, index) => {
                if (
                  index === prevMessages.length - 1 &&
                  message.sender === "bot"
                ) {
                  return { ...message, blobUrl: completeAudioUrl };
                }
                return message;
              });

              return updatedMessages;
            });

            completeAudio = [];
          }
        }
      };
    }
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [ws]);

  useEffect(() => {
    const playNextAudioChunk = () => {
      if (audioQueue.length > 0 && !isPlaying) {
        setIsPlaying(true);
        const nextAudioChunk = audioQueue[0];
        if (!nextAudioChunk) {
          setIsPlaying(false);
          return; // Exit the function if the next chunk is not valid
        }
        const audioUrl = URL.createObjectURL(nextAudioChunk);
        console.log(audioUrl);
        audioRef.current.src = audioUrl;
        audioRef.current
          .play()
          .then(() => {
            setAudioQueue((prevQueue) => prevQueue.slice(1));
          })
          .catch((error) => {
            console.error("Error playing audio:", error);
            setIsPlaying(false);
            // empty the queue
            setAudioQueue([]);
          });

        audioRef.current.onended = () => {
          setIsPlaying(false);
          URL.revokeObjectURL(audioUrl);
        };
      }
    };

    playNextAudioChunk();
  }, [audioQueue, isPlaying]);

  const handleSendAudio = async (blobUrl: string) => {
    setIsLoading(true);
    const messageId = Date.now(); // Unique identifier for the message
    const userMessage: Message = {
      id: messageId,
      sender: "user",
      blobUrl,
      text: "",
    };
    console.log("Adding audio message with ID:", messageId);
    setMessages((messages) => [...messages, userMessage]);

    fetch(blobUrl)
      .then((res) => res.blob())
      .then((blob) => blob.arrayBuffer())
      .then((arrayBuffer) => {
        const audioIdentifier = new Uint8Array([0xa0]);
        const audioData = new Uint8Array(arrayBuffer);
        const messageIdData = new Uint8Array(
          new TextEncoder().encode(messageId.toString())
        );

        console.log("messageIdData: ", messageIdData);

        // Calculate length of messageIdData and store in a 2-byte array
        const messageIdLength = new Uint16Array([messageIdData.length]);

        // Combine all data: Identifier, MessageID Length, MessageID, Audio Data
        const combinedData = new Uint8Array(
          audioIdentifier.length +
            messageIdLength.byteLength +
            messageIdData.length +
            audioData.length
        );

        combinedData.set(audioIdentifier);
        combinedData.set(
          new Uint8Array(messageIdLength.buffer),
          audioIdentifier.length
        );
        combinedData.set(
          messageIdData,
          audioIdentifier.length + messageIdLength.byteLength
        );
        combinedData.set(
          audioData,
          audioIdentifier.length +
            messageIdLength.byteLength +
            messageIdData.length
        );

        if (ws) {
          ws.send(combinedData.buffer);
        }
      });
  };

  const handleSendPrompt = async () => {
    console.log("handleSendPrompt");
    setIsLoading(true);
    const payload = JSON.stringify({ text: prompt });
    const messageId = Date.now();
    const textIdentifier = new Uint8Array([0xa1]);
    const textData = textEncoder.encode(prompt);
    const combinedData = new Uint8Array(
      textIdentifier.length + textData.length
    );
    combinedData.set(textIdentifier);
    combinedData.set(textData, textIdentifier.length);
    if (ws) {
      console.log("sending prompt: ", prompt);
      ws.send(combinedData.buffer);
    }
    const userMessage: Message = {
      id: messageId,
      sender: "user",
      blobUrl: "",
      text: prompt,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setPrompt("");
  };

  return (
    <div className="h-screen overflow-y-hidden">
      {/* Title */}

      <Title setMessages={setMessages} token={token} />
      <div className="flex flex-col justify-between h-full overflow-y-scroll pb-96">
        {/* Conversation */}
        <div className="mt-5 px-5">
          {messages?.map((message, index) => {
            //index is
            return (
              <div
                key={message.id || index}
                className={
                  "flex " +
                  (message.sender === "bot" ? "justify-end" : "justify-start") // this means if the sender is bot, justify to the right, else justify to the left
                }>
                {/* Individual Message Container */}
                <div className="flex flex-col mt-4 max-w-lg">
                  {/* Box Container */}
                  <div className="border p-4 bg-gray-100 rounded-md shadow">
                    {/* Conditionally Render Message Placeholder */}
                    <div className="mb-2">{message.text}</div>

                    {/* Audio Message */}
                    <audio
                      // ref={audioRef}
                      src={message.blobUrl}
                      className="appearance-none"
                      controls
                      preload="auto" // Preload the audio
                    />
                  </div>
                </div>
              </div>
            );
          })}

          {messages.length == 0 && !isLoading && (
            <div className="text-center font-light italic mt-10">
              Send a message...
            </div>
          )}

          {isLoading && (
            <div className="text-center font-light italic mt-10 animate-pulse">
              Gimme a few seconds...
            </div>
          )}
        </div>

        {/* Recorder */}
        <div className="fixed bottom-0 w-full py-6 border-t text-center bg-sky-800">
          <div className="mb-4">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="message"
              className="w-2/4 p-2 rounded-full border"
            />
            <SendPromptButton handleSendPrompt={handleSendPrompt} />
          </div>

          <div className="flex justify-center items-center w-full">
            <div>
              <RecordMessage handleStopRecording={handleSendAudio} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ControllerWebsocket;
