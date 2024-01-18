import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties

import FlashcardArray from "../games/Flashcard1/components/FlashcardArry/FlashcardArray";
const cards = [
  {
    id: 1,
    frontHTML: "Eins",
    backHTML: "One",
    options: ["One", "Two", "Thre"],
  },
  {
    id: 2,
    frontHTML: "Zwei",
    backHTML: "Two",
    options: ["Sacramento", "Los Angeles", "San Francisco"],
  },
  {
    id: 3,
    frontHTML: "Drei",
    backHTML: "Three",
    options: ["Albany", "New York", "Buffalo"],
  },
  {
    id: 4,
    frontHTML: "Vier",
    backHTML: "Four",
    options: ["Tallahassee", "Orlando", "Jacksonville"],
  },
  {
    id: 5,
    frontHTML: "Fünf",
    backHTML: "Five",
    options: ["Austin", "Houston", "San Antonio"],
  },
  {
    id: 6,
    frontHTML: "Sechs",
    backHTML: "Six",
    options: ["Santa Fe", "Albuquerque", "Las Cruces"],
  },
  {
    id: 7,
    frontHTML: "Sieben",
    backHTML: "Seven",
    options: ["Phoenix", "Tucson", "Mesa"],
  },
];
const FlashcardPage: React.FC<{}> = () => {
  const navigate = useNavigate();
  // add background
  const pageStyle: CSSProperties = {
    backgroundColor: "#F5F3FF",
    minHeight: "100vh",
    padding: "20px",
    display: "flex",
    justifyContent: "center",
    textAlign: "center",
    alignItems: "center",
  };

  return (
    <div className="home-container" style={pageStyle}>
      <FlashcardArray cards={cards} cycle={true} />
    </div>
  );
};

export default FlashcardPage;
