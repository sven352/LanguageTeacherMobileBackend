import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties
import axios from "axios";
import FlashcardArray from "../games/Flashcard1/components/FlashcardArry/FlashcardArray";
import { REST_URL } from "../config";

const FlashcardPage: React.FC<{}> = () => {
  const [inputContent, setInputContent] = useState("");
  const [cards, setCards] = useState([]); // Store cards received from backend

  const handleSubmit = async () => {
    try {
      const response = await axios.post(
        // "http://localhost:8000/generateflashcards",
        `${REST_URL}generateflashcards`,
        { text: inputContent }
      );
      console.log("response.data: ", response.data.flashCardContent.flashcards);
      setCards(response.data.flashCardContent.flashcards); // Assuming the backend sends the cards in the response

      console.log("cards: ", cards);
    } catch (error) {
      console.error("Error fetching cards from backend", error);
    }
  };

  const navigate = useNavigate();
  // add background

  // Page layout styles
  const pageStyle: CSSProperties = {
    backgroundColor: "#F5F3FF",
    minHeight: "100vh",
    padding: "20px",
    display: "flex",
    justifyContent: "space-between", // Adjust as needed
  };

  // Input column styles
  const inputColumnStyle: CSSProperties = {
    width: "40%", // Adjust the width as needed
    paddingRight: "20px", // Space between columns
  };

  // Flashcards column styles
  const flashcardsColumnStyle: CSSProperties = {
    width: "60%", // Adjust the width as needed
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  };

  return (
    <div className="menu-container" style={pageStyle}>
      <div style={inputColumnStyle}>
        <textarea
          value={inputContent}
          onChange={(e) => setInputContent(e.target.value)}
          placeholder="Paste content here"
          style={{ width: "100%", minHeight: "150px" }}
        />
        <button onClick={handleSubmit}>Generate Flashcards</button>
      </div>
      {/* <div style={flashcardsColumnStyle}> */}
      {/* {cards.length > 0 && <FlashcardArray cards={cards} cycle={true} />} */}
      <FlashcardArray cards={cards} cycle={true} />
      {/* </div> */}
    </div>
  );
};

export default FlashcardPage;
