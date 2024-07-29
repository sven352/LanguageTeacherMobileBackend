import React, { FC, createContext, useState, useContext, useRef } from "react";
import { Message } from "../types/MessageType";
import { User } from "../types/UserType";
import useSocket from "../hooks/useSocket";
import { UserContext } from "./user";
import { AppSettingsContext } from "./settings";
import { REST_URL } from "../config";
import { Navigate } from "react-router-dom";
import { useNavigate } from "react-router-dom";
// import ChatContext from "./chatContext";

interface  ChatContextType {
    // audioRef: React.MutableRefObject<HTMLAudioElement>;
    messages: Message[];
    setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
    messageQueue: Message[];
    setMessageQueue: React.Dispatch<React.SetStateAction<Message[]>>;
    isProcessingMessage: boolean;
    setIsProcessingMessage: React.Dispatch<React.SetStateAction<boolean>>;
    audioQueue: Blob[];
    setAudioQueue: React.Dispatch<React.SetStateAction<Blob[]>>;
    isPlaying: boolean;
    setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
    isMuted: boolean;
    setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
    prompt: string;
    setPrompt: React.Dispatch<React.SetStateAction<string>>;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    showSuggestions: boolean;
    setShowSuggestions: React.Dispatch<React.SetStateAction<boolean>>;
    suggestions: string[];
    setSuggestions: React.Dispatch<React.SetStateAction<string[]>>;
    useMic: boolean;
    setUseMic: React.Dispatch<React.SetStateAction<boolean>>;
    redirect: boolean;
    setRedirect: React.Dispatch<React.SetStateAction<boolean>>;
    category: string;
    setCategory: React.Dispatch<React.SetStateAction<string>>;
    topic: string;
    setTopic: React.Dispatch<React.SetStateAction<string>>;
    subtopic: string;
    setSubtopic: React.Dispatch<React.SetStateAction<string>>;
    socket: any;
    // handleSendAudio: (blobUrl: string) => void;
    // handleSendPrompt: () => void;
};

const initialContext: ChatContextType = {
    // audioRef: useRef(new Audio()),
    messages: [],
    setMessages: () => {},
    messageQueue: [],
    setMessageQueue: () => {},
    isProcessingMessage: false,
    setIsProcessingMessage: () => {},
    audioQueue: [],
    setAudioQueue: () => {},
    isPlaying: false,
    setIsPlaying: () => {},
    isMuted: false,
    setIsMuted: () => {},
    prompt: "",
    setPrompt: () => {},
    isLoading: false,
    setIsLoading: () => {},
    showSuggestions: false,
    setShowSuggestions: () => {},
    suggestions: [],
    setSuggestions: () => {},
    useMic: true,
    setUseMic: () => {},
    redirect: false,
    setRedirect: () => {},
    category: "",
    setCategory: () => {},
    topic: "",
    setTopic: () => {},
    subtopic: "",
    setSubtopic: () => {},
    socket: null,
    // handleSendAudio: () => {},
    // handleSendPrompt: () => {},
};


const ChatContext = createContext<ChatContextType>(initialContext);



export const ChatProvider: FC<{ children: React.ReactNode }> = ({ children }) => {
    // const audioRef = useRef(new Audio());
    const [messages, setMessages] = useState<Message[]>([]);
    const [messageQueue, setMessageQueue] = useState<Message[]>([]);
    const [isProcessingMessage, setIsProcessingMessage] = useState(false);
    const [audioQueue, setAudioQueue] = useState<Blob[]>([]);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [prompt, setPrompt] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [useMic, setUseMic] = useState(true);
    const [redirect, setRedirect] = useState(false);
    const [category, setCategory] = useState("");
    const [topic, setTopic] = useState("");
    const [subtopic, setSubtopic] = useState("");


    const { currentUser } = useContext(UserContext) as { currentUser: User };
    const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as {
        uiLanguage: string;
        studyLanguage: string;
    };

    const iconSize = "32";
    const token = currentUser ? currentUser.accessToken : null;
    if (!token) {
        console.log("No token available, cannot establish connection");
        return <Navigate to="/login" />;
    }

    // const socket = useSocket("http://localhost:8000", token); // Custom hook for socket connection
    // console.log(
    //     "usesocket studylanguage",
    //     studyLanguage,
    //     "uilanguage",
    //     uiLanguage
    // );
    const socket = useSocket(`${REST_URL}`, token);
    if (socket?.disconnected) {
        console.log("Socket disconnected, attempting to reconnect");
        socket.connect();
        socket.emit("startSession", {roleplayActive: false}) //{ studyLanguage, uiLanguage });
    }
    
    return <ChatContext.Provider value={{
        // audioRef,
        messages, setMessages,
        messageQueue, setMessageQueue,
        isProcessingMessage, setIsProcessingMessage,
        audioQueue, setAudioQueue,
        isPlaying, setIsPlaying,
        isMuted, setIsMuted,
        prompt, setPrompt,
        isLoading, setIsLoading,
        showSuggestions, setShowSuggestions,
        suggestions, setSuggestions,
        useMic, setUseMic,
        redirect, setRedirect,
        category, setCategory,
        topic, setTopic,
        subtopic, setSubtopic,
        socket,
        // handleSendAudio,
        // handleSendPrompt,
    }}>{children}</ChatContext.Provider>
    
}

export const useChat = () => useContext(ChatContext);
