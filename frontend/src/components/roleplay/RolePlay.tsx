import React, {useCallback, useContext, useEffect } from "react";
import { useNavigate, Navigate, useParams } from "react-router-dom";
import OptionMenu from "../OptionMenu";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import useSocket from "../../hooks/useSocket";
import { UserContext } from "../../context/user";
import { AppSettingsContext } from "../../context/settings";
import { REST_URL } from "../../config";
import { User } from "../../types/UserType";
import { categoryOptions } from "./categoryOptions";
import ControllerSocket from "../chat/ControllerSocket";
import { topicsDict } from "./topicsDict";
// import { ChatProvider } from "../../context/chatContext";
import { useChat } from "../../context/chatContext";



const Focus: React.FC<{}> = () => {
  let {category} = useParams();
  let {topic} = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [topics, setTopics] = React.useState<string[]>([]);
  const [subtopics, setSubtopics] = React.useState<string[]>([]);
  // const [tasks, setTasks] = React.useState<string[]>([]);
  // const [selectedTopic, setSelectedTopic] = React.useState<string>("");
  const [selectedSubtopic, setSelectedSubtopic] = React.useState<string>("");
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as { uiLanguage: string, studyLanguage: string };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }  
  
  const {socket, subtopic, setSubtopic, setTopic, setCategory} = useChat()
//   const createTopics = (category: string) => {
//     if (socket) {
//       socket.emit("createTopics", { category: category });
//     }
//   }
  const handleCategoryClick = (item: string) => {
    // setCategory(t(item))
    // setTopics(topicsDict[item]);
    setCategory(item)
    console.log(category)
    console.log(topic)
    navigate(`/roleplay/${item}`)
    // navigate(`/roleplay/${item}`)
    // createTopics(t(item));
  }

  const handleTopicClick = (topic: string) => {
    // socket?.emit("creatTasks", { room: topic });
    setTopic(topic);
    // setSelectedTopic(topic);
    navigate(`/roleplay/${category}/${topic.replace(/ /g, "-")}`)
    // navigate("/" + "roleplay");
  }

  const handleSubtopicClick = (subtopic: string) => {
    setSubtopic(subtopic);
    // setSelectedSubtopic(subtopic);
    // navigate(`/roleplay/${category}/${topic.replace(/ /g, "-")}/${subtopic.replace(/ /g, "-")}`)
  }


  useEffect(() => {
    if (socket) {
      // if (socket?.disconnected) {
      //   console.log("Socket disconnected, attempting to reconnect");
      //   socket.connect();
      //   socket.emit("startSession", { studyLanguage, uiLanguage });
      // }        
      socket.on("topicsCreated", (data: any) => {
        const array = JSON.parse(data.topics.replace(/'/g, '"'));
        setTopics(array);
      });
    }
  }, [socket]); 

  const categories = useCallback(() => {
    return (
      <div className="menu-options-container">
        <div className="flex flex-row w-full justify-center align-middle">
          <div className="flex w-6 ml-6 cursor-pointer" onClick={()=>{
            setCategory("");
            navigate(-1);

          }
          }>Back</div>
          <div className="flex grow justify-center">{category}</div>
          <div className="flex w-6 mr-6"></div>
        </div>        
        {Object.keys(topicsDict).map((item, index) => (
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
  }, [category, navigate]);

  const categoryPage = useCallback((category: string) => {
    return (
      <div className="menu-options-container">
        <div className="flex flex-row w-full justify-center align-middle">
          <div className="flex w-6 ml-6 cursor-pointer" onClick={()=>{
            setCategory("");
            navigate(-1);

          }
          }>Back</div>
          <div className="flex grow justify-center">{category}</div>
          <div className="flex w-6 mr-6"></div>
        </div>
        {Object.keys(topicsDict[category]).map((topic, index) => (
            <div
                key={topic + index}
                onClick={() => handleTopicClick(topic)} // Pass the 'topic' argument to the 'handleTopicClick' function
                className="menu-item"
            >
                {t(topic)}
            </div>
        ))}
      </div>          
    );
  }, [category, topics, navigate]);
  
  const topicPage = useCallback((topic: string) => {
    return (
      <div className="menu-options-container">
        <div className="flex flex-row w-full justify-center align-middle">
          <div className="flex w-6 ml-6 cursor-pointer" onClick={()=>{
          setTopic("");
          navigate(-1);
          }
          }>Back</div>
          <div className="flex grow justify-center">{topic}</div>
          <div className="flex w-6 mr-6"></div>
        </div>
        {category && topic && topicsDict[category][topic].map((subtopic, index) => (
          <div
            key={subtopic + index}
            onClick={() => handleSubtopicClick(subtopic)} // Pass the 'subtopic' argument to the 'handleSubtopicClick' function
            className="menu-item"
          >
            {t(subtopic)}
          </div>
        ))}
      </div>
    );
        }, [category, topics, subtopics, navigate]);

return (
    // conditional rendering
    subtopic ? (
        // <ChatProvider>
            <ControllerSocket taskbar={true} />
        // </ChatProvider>
    ) : (
        <OptionMenu title={t("Roleplay")} content={category ? (topic ? topicPage(topic.replace(/-/g, " ")) : categoryPage(category)) : categories()} />
    )
);
};

export default Focus;
