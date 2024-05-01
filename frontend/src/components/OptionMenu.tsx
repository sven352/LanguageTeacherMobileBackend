import React, { useState, useContext, useEffect } from "react";
import { Link } from "react-router-dom";
import "flag-icons";
import { AppSettingsContext } from "../context/settings";
import LanguageSelectorModal from "../pages/modals/LanguageSelectorModal";


interface OptionMenuProps {
  title: string;
  content: React.ReactNode;
}

const OptionMenu: React.FC<OptionMenuProps> = ( { title, content } ) => {
  const [isOpen, setIsOpen] = useState(false);
  const { studyLanguage } = useContext(AppSettingsContext);
  // console.log("studyLanguage", studyLanguage);
  const handleChange = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className="menu-container">
      <div className="top-bar">
        <div style={{width: "80px"}}>
        <button onClick={handleChange}>
          <span
            className={`fi fi-${studyLanguage} top-bar-flag`}
          ></span>
        </button>
        </div>
        <div
          className="top-bar-heading"
        >
          {title}
        </div>
        <div className="top-bar-streak">
          <div >
            1040
          </div>
          <div style={{paddingBottom: "16px"}}>
            <Link to="/home">
                <svg
                style={{ marginTop: 10 }}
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
      </div>
      {/* <div className="menu-options-container"> */}
            {content}
        {isOpen && <LanguageSelectorModal onClose={handleChange} />}
    </div>
  );
};

export default OptionMenu;
