import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties

const Focus: React.FC<{}> = () => {
  const navigate = useNavigate();


  return (
    <div className="menu-container">
      <div
        onClick={() => navigate("/vocabulary")}
        className="menu-item"
      >
        WORTSCHATZ
      </div>
      <div
        onClick={() => navigate("/grammarly")}
        className="menu-item"
      >
        GRAMMATIK
      </div>
      <div
        onClick={() => navigate("/speaking")}
        className="menu-item"
      >
        SPRECHEN
      </div>
    </div>
  );
};

export default Focus;
