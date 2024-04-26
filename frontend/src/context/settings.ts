// settings context
import React, { createContext, useContext, useState } from "react";

// interface
interface AppSettingsContextType {
    studyLanguage: Languages;
    uiLanguage: Languages;
    uiTheme: Themes;
    setStudyLanguage: (language: Languages) => void;
    setUiLanguage: (language: Languages) => void;
    setUiTheme: (theme: Themes) => void;
}

interface ChatPreferencesContextType {
    showChat: boolean;
    voice: string;
    speed: number;
    difficulty: number;
    correction: boolean;
    prompt: string;
}


export enum Languages {
    us = "us",
    de = "de",
    fr = "fr",
    it = "it",
    es = "es",
    pt = "pt",
    ru = "ru",
    jp = "jp",
    cn = "cn",
}

export enum Themes {
    light = "light",
    dark = "dark",
}

// Create a new context
export const AppSettingsContext = createContext<AppSettingsContextType>( {} as AppSettingsContextType);
export const ChatPreferencesContext = createContext<ChatPreferencesContextType>( {} as ChatPreferencesContextType);