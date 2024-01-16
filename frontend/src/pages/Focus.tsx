import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties

const Focus: React.FC<{}> = () => {
  const navigate = useNavigate();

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
        onClick={() => navigate("/vocabulary")}
        className="menu-item"
        style={menuStyle}
      >
        WORTSCHATZ
      </div>
      <div
        onClick={() => navigate("/grammarly")}
        className="menu-item"
        style={menuStyle}
      >
        GRAMMATIK
      </div>
      <div
        onClick={() => navigate("/speaking")}
        className="menu-item"
        style={menuStyle}
      >
        SPRECHEN
      </div>
    </div>
  );
};

export default Focus;
