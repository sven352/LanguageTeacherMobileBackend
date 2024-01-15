// src/components/HomePage.tsx

// src/components/HomePage.tsx

import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties

const HomePage: React.FC = () => {
  const navigate = useNavigate();

  // TODO move this to a seperat css file, or convert it to tailwind
  const menuStyle: CSSProperties = {
    display: "flex", // Correct type instead of string
    flexDirection: "column", // Correct type instead of string
    alignItems: "center",
    justifyContent: "center",
    height: "150px", // Adjust height as needed
    margin: "20px auto",
    borderRadius: "10px",
    backgroundColor: "#6D28D9", // Your purple background color
    color: "white",
    fontSize: "1.5em", // Adjust font size as needed
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0 4px 8px rgba(0, 0, 0, 0.4)", // Simple shadow for depth
    maxWidth: "40%",
    textAlign: "center",
  };

  // add background
  const pageStyle: CSSProperties = {
    backgroundColor: "#F5F3FF", // Your desired background color
    minHeight: "100vh", // Make sure it covers the full height
    padding: "20px",
    textAlign: "center",
    //TODO add background color
  };

  return (
    <div className="home-container" style={pageStyle}>
      <div
        onClick={() => navigate("/fokus")}
        className="menu-item"
        style={menuStyle}
      >
        FOCUS
      </div>
      <div
        onClick={() => navigate("/lernplan")}
        className="menu-item"
        style={menuStyle}
      >
        STUDY PLAN
      </div>
    </div>
  );
};

export default HomePage;
