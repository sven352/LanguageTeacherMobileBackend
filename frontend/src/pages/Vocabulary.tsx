import React from "react";
import { useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties
import { Dashboard } from "../components/TopicDashboard/Dashboard";

const Vocabulary: React.FC<{}> = () => {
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
    <div className="menu-container" style={pageStyle}>
      <Dashboard />
    </div>
  );
};

export default Vocabulary;
