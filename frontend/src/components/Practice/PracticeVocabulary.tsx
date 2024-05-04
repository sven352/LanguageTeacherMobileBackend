import "./PracticeVocabulary.css";
import React, { useState } from "react";
import BasicNavBar from "../BasicNavbar";

const PracticeVocabulary = () => {
  const vocabulary = [
    { german: "hallo", french: "bonjour" },
    { german: "auf wiedersehen", french: "au revoir" },
    { german: "bitte", french: "s'il vous plaît" },
    { german: "danke", french: "merci" },
    { german: "ja", french: "oui" },
    { german: "nein", french: "non" },
    { german: "entschuldigung", french: "pardon" },
    { german: "ich heiße", french: "je m'appelle" },
    { german: "wie heißen Sie", french: "comment vous appelez-vous" },
    { german: "wie geht's", french: "comment ça va" },
    { german: "gut", french: "bien" },
    { german: "schlecht", french: "mal" },
    { german: "ich komme aus", french: "je viens de" },
  ];

  const firstWord = vocabulary[0]; // Get the first word
  const [isMuted, setIsMuted] = useState(false);

  return (
    <div className="menu-container">
      <BasicNavBar setIsMuted={setIsMuted} isMuted={isMuted} />
      <div className="word-box">
        <div className="word-container">
          <div className="french-word">{firstWord.french}</div>
          <div className="german-word">{firstWord.german}</div>
        </div>
      </div>
    </div>
  );
};

export default PracticeVocabulary;

//// Gleich wie oben Plus Für jedes Wort  eine kurze Beschreibung in Deutsch wann das wort eingesetzt wird
// const vocabulary_and_description = [
//   { german: "hallo", french: "bonjour", description: "Begrüßung" },
//   {
//     german: "auf wiedersehen",
//     french: "au revoir",
//     description: "Verabschiedung",
//   },
//   {
//     german: "bitte",
//     french: "s'il vous plaît",
//     description:
//       "Höflichkeitsformel, Wortwörtlich: wenn es Ihnen gefällt, oder Sinngemäss: ich bitte Sie",
//   },
//   { german: "danke", french: "merci", description: "Dankesformel" },
//   { german: "ja", french: "oui", description: "Zustimmung" },
//   { german: "nein", french: "non", description: "Ablehnung" },
//   {
//     german: "entschuldigung",
//     french: "pardon",
//     description: "Entschuldigung",
//   },
//   {
//     german: "ich heiß",
//     french: "je m'appelle",
//     description: "Vorstellung, ",
//   },
//   {
//     german: "wie heißen Sie",
//     french: "comment vous appelez-vous",
//     description: "Frage nach Namen",
//   },
//   {
//     german: "wie geht's",
//     french: "comment ça va",
//     description: "Frage nach Befinden",
//   },
//   { german: "gut", french: "bien", description: "Zustand" },
//   { german: "schlecht", french: "mal", description: "Zustand" },
//   { german: "ich komme aus", french: "je viens de", description: "Herkunft" },
// ];
