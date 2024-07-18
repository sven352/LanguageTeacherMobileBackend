import React, {useCallback, useContext, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import OptionMenu from "../components/OptionMenu";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import useSocket from "../hooks/useSocket";
import { UserContext } from "../context/user";
import { AppSettingsContext } from "../context/settings";
import { REST_URL } from "../config";
import { User } from "../types/UserType";



const Focus: React.FC<{}> = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as { uiLanguage: string, studyLanguage: string };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }  
  // const socket = useSocket(REST_URL, token);
  // if (socket?.disconnected) {
  //   console.log("Socket disconnected, attempting to reconnect");
  //   socket.connect();
  //   socket.emit("startSession", { studyLanguage, uiLanguage });
  // }  

  const items = ["roleplay"];

  const handleClickOption = (item: string) => {
    navigate("/" + item);
  }

  const options = useCallback(() => {
    return (
      <div className="menu-options-container">
        {items.map((item, index) => (
          <div
            key={item + index}
            onClick={() => handleClickOption(item)}
            className="menu-item"
          >
            {t(item)}
          </div>
        ))}
      </div>
    );
  }, [items, navigate]);

  return (
    // conditional rendering
    <OptionMenu title={t("Focus")} content={options()} />

  );
};

export default Focus;


      // <div className= "options-container">
      //   <div
      //     onClick={() => navigate("/vocabulary")}
      //     className="menu-item"
      //   >
      //     WORTSCHATZ
      //   </div>
      //   <div
      //     onClick={() => navigate("/grammarly")}
      //     className="menu-item"
      //   >
      //     GRAMMATIK
      //   </div>
      //   <div
      //     onClick={() => navigate("/speaking")}
      //     className="menu-item"
      //   >
      //     SPRECHEN
      //   </div>
        // </div>
