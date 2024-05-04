import React, { useState, useContext, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import "flag-icons";
import { AppSettingsContext } from "../context/settings";
import LanguageSelectorModal from "./modals/LanguageSelectorModal";
import OptionMenu from "../components/OptionMenu";
import Grow from "@mui/material/Grow";
import Fade from "@mui/material/Fade";
import PracticeVocabulary from "../components/Practice/PracticeVocabulary";

const Practice: React.FC = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { studyLanguage } = useContext(AppSettingsContext);
  const navigate = useNavigate();
  // console.log("studyLanguage", studyLanguage);
  const handleChange = () => {
    setIsOpen(!isOpen);
  };
  // useEffect(() => {
  //   console.log("studyLanguage", studyLanguage);
  // }, [studyLanguage])
  const content = useCallback(() => {
    return (
      <div className="menu-options-container">
        <div
          onClick={() => navigate("/practice-vocabulary")}
          className="menu-item"
          // style={menuStyle}
        >
          {t("Vocabulary")}
        </div>
      </div>
    );
  }, [navigate]);

  return <OptionMenu title={t("Practice")} content={content()} />;
};

export default Practice;
