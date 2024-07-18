import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import HttpBackend from "i18next-http-backend";
import LanguageDetector from "i18next-browser-languagedetector";
import { REST_URL } from "../config";

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: "en",
    debug: false,
    backend: {
      loadPath: `${REST_URL}translations/{{lng}}`,
      requestOptions: {
        cache: "no-store",
      },
    },

    // detection: {
    //   order: ["path", "navigator", "localStorage"],
    //   lookupFromPathIndex: 0,
    // },
    react: {
      useSuspense: true,
    },
  });

  export default i18n;
