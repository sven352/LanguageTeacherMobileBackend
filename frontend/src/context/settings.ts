// settings context
import React, { createContext, useContext, useState } from "react";

// interface
interface AppSettingsContextType {
    studyLanguage: Languages;
    UILanguage: Languages;
    UITheme: Themes;
    setStudyLanguage: (language: Languages) => void;
    setUILanguage: (language: Languages) => void;
    setUITheme: (theme: Themes) => void;
}

enum Languages {
    en = "en",
    de = "de",
    fr = "fr",
    it = "it",
    es = "es",
    pt = "pt",
    ru = "ru",
    ja = "ja",
    zh = "zh",
}

enum Themes {
    light = "light",
    dark = "dark",
}

// Create a new context
export const AppSettingsContext = createContext<AppSettingsContextType>( {} as AppSettingsContextType);
