import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties

const Grammarly: React.FC<{}> = () => {
  const navigate = useNavigate();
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
      <div>GRAMMARLY</div>
    </div>
  );
};

export default Grammarly;
