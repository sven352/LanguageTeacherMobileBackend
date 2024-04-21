// src/components/HomePage.tsx

// src/components/HomePage.tsx

import React, {useState} from "react";
import { Link, useNavigate } from "react-router-dom";
import { CSSProperties } from "react"; // Import CSSProperties
import "flag-icons";
import LanguageSelectorModal from "./modals/LanguageSelectorModal"

const HomePage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const navigate = useNavigate();

  const handleOpenModal = () => {
    setIsModalOpen(true);
  }

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  return (
    <div className="menu-container">
      <div className="home-title">
        <button onClick={handleOpenModal}>
          <span className="fi fi-de" style={{ width: 40, height: 40, borderRadius:25, marginTop:10 }}></span>
        </button>
        <div style={{ width: "50%", maxWidth:"400px"}}></div>
        <div className="flex flex-row">
          <div
            style={{
              paddingTop: 10,
              fontSize: "1.5rem",
              fontWeight: "bold",
              color: "rgb(91, 33, 182)",
            }}
          >
            104
          </div>
          <Link to="/home">
            <svg
            style={{marginTop: 10}}
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              fill="rgb(91, 33, 182)"
              viewBox="0 0 16 16"
            >
              <path d="M8 16c3.314 0 6-2 6-5.5 0-1.5-.5-4-2.5-6 .25 1.5-1.25 2-1.25 2C11 4 9 .5 6 0c.357 2 .5 4-2 6-1.25 1-2 2.729-2 4.5C2 14 4.686 16 8 16m0-1c-1.657 0-3-1-3-2.75 0-.75.25-2 1.25-3C6.125 10 7 10.5 7 10.5c-.375-1.25.5-3.25 2-3.5-.179 1-.25 2 1 3 .625.5 1 1.364 1 2.25C11 14 9.657 15 8 15" />
            </svg>
          </Link>
        </div>
      </div>
      <div
        onClick={() => navigate("/fokus")}
        className="menu-item"
        // style={menuStyle}
      >
        FOCUS
      </div>
      <div
        onClick={() => navigate("/lernplan")}
        className="menu-item"
        // style={menuStyle}
      >
        STUDY PLAN
      </div>
      {isModalOpen && <LanguageSelectorModal onClose={handleCloseModal}/>}
    </div>
  );
};

export default HomePage;
