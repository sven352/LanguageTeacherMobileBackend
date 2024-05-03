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
  const [category, setCategory] = React.useState<string>("");
  const [topics, setTopics] = React.useState<string[]>([]);
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as { uiLanguage: string, studyLanguage: string };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }  
  const socket = useSocket(REST_URL, token);
  if (socket?.disconnected) {
    console.log("Socket disconnected, attempting to reconnect");
    socket.connect();
    socket.emit("startSession", { studyLanguage, uiLanguage });
  }  

  const items = ["Travel", "Work", "EverydayLife", "Socializing", "School", "Education", "Emergency",
  "HealthAndWellness", "CultureAndCustoms", "Technology"];

  const createTopics = (category: string) => {
    if (socket) {
      socket.emit("createTopics", { category: category });
    }
  }
  const handleCategoryClick = (item: string) => {
    setCategory(t(item))
    createTopics(t(item));
  }

  useEffect(() => {
    if (socket) {
      socket.on("topicsCreated", (data: any) => {
        const array = JSON.parse(data.topics.replace(/'/g, '"'));
        setTopics(array);
      });
    }
  }, [socket]); 


  const categories = useCallback(() => {
    return (
      <div className="menu-options-container">
        {items.map((item, index) => (
          <div
            key={item + index}
            onClick={() => handleCategoryClick(item)}
            className="menu-item"
          >
            {t(item)}
          </div>
        ))}
      </div>
    );
  }, [items, navigate]);

  const categoryPage = useCallback(() => {
    return (
      <div className="menu-options-container">
        <div className="flex flex-row w-full justify-center align-middle">
          <div className="flex w-6 ml-6 cursor-pointer" onClick={()=>setCategory("")}>Back</div>
          <div className="flex grow justify-center">{category}</div>
          <div className="flex w-6 mr-6"></div>
        </div>
        {topics.map((topic, index) => (
          <div
            key={topic + index}
            onClick={() => navigate("/" + "roleplay")}
            className="menu-item"
          >
            {t(topic)}
          </div>
        ))}
      </div>          
    );
  }, [category, topics, navigate]);   

  return (
    // conditional rendering
    <OptionMenu title={t("Focus")} content={
      category ? categoryPage() : categories()
    } />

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
