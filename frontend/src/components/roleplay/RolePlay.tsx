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
import ControllerSocket from "../chat/ControllerSocket";
// import { ChatProvider } from "../../context/chatContext";
import { useChat } from "../../context/chatContext";



const Focus: React.FC<{}> = () => {
  const {category} = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [topics, setTopics] = React.useState<string[]>([]);
  const [tasks, setTasks] = React.useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = React.useState<string>("");
  const { currentUser } = useContext(UserContext) as { currentUser: User };
  const { uiLanguage, studyLanguage } = useContext(AppSettingsContext) as { uiLanguage: string, studyLanguage: string };
  const token = currentUser ? currentUser.accessToken : null;
  if (!token) {
    console.log("No token available, cannot establish connection");
    return <Navigate to="/login" />;
  }  
  
  const {socket, setTopic, setCategory} = useChat()
  // if (socket?.disconnected) {
  //   console.log("Socket disconnected, attempting to reconnect");
  //   socket.connect();
  //   socket.emit("startSession", { studyLanguage, uiLanguage });
  // }  

  const items = ["Travel", "Work", "EverydayLife", "Socializing", "School", "Education", "Emergency",
  "HealthAndWellness", "CultureAndCustoms", "Technology"];

  const topicsDict: { [key: string]: string[] } = {
    "Travel": ["At the ticket counter", "At the platform", "On the train", "At the information desk", "At the station"],
    // "Travel": ["Hotel", "Airport", "Train", "Bus", "Taxi", "Car", "Restaurant", "Bar", "Cafe", "Shopping", "Directions", "Smalltalk with locals"],
    // "Work": ["Office", "Meeting", "Interview", "Email", "Phone", "Presentation", "BusinessTrip", "Job", "Colleagues", "Workplace"],
    // "EverydayLife": ["Family", "Friends", "Hobbies", "Food", "Shopping", "Weather", "Home", "Garden", "Pets", "Neighborhood"],
    // "Socializing": ["Party", "Bar", "Cafe", "Club", "Concert", "Event", "Date", "Meeting", "Wedding", "Funeral"],
    // "School": ["Classroom", "Teacher", "Student", "Homework", "Exam", "Library", "SchoolTrip", "Bullying", "Graduation", "Recess"],
    // "Education": ["University", "College", "Course", "Degree", "Diploma", "Lecture", "Seminar", "Thesis", "Research", "Study"],
    // "Emergency": ["Hospital", "Police", "Fire", "Ambulance", "Accident", "Injury", "EmergencyCall", "FirstAid", "Natural disaster", "Robbery"],
    // "HealthAndWellness": ["Doctor", "Dentist", "Pharmacy", "Therapist", "Gym", "Yoga", "Meditation", "Diet", "Nutrition", "Sleep"],
    // "CultureAndCustoms": ["Traditions", "Festivals", "Holidays", "Religion", "Ceremony", "Wedding", "Funeral", "Customs", "Etiquette", "Superstitions"],
    // "Technology": ["Computer", "Smartphone", "Tablet", "Internet", "SocialMedia", "Email", "Software", "Hardware", "Programming", "Gaming"]
  };

//   const createTopics = (category: string) => {
//     if (socket) {
//       socket.emit("createTopics", { category: category });
//     }
//   }
  const handleCategoryClick = (item: string) => {
    // setCategory(t(item))
    // setTopics(topicsDict[item]);
    setCategory(item)
    navigate(`/roleplay/${item}`)
    // navigate(`/roleplay/${item}`)
    // createTopics(t(item));
  }

  const handleTopicClick = (topic: string) => {
    // socket?.emit("creatTasks", { room: topic });
    setTopic(topic);
    setSelectedTopic(topic);
    // navigate("/" + "roleplay");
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

  const categoryPage = useCallback((category: string) => {
    return (
      <div className="menu-options-container">
        <div className="flex flex-row w-full justify-center align-middle">
          <div className="flex w-6 ml-6 cursor-pointer" onClick={()=>navigate(-1)}>Back</div>
          <div className="flex grow justify-center">{category}</div>
          <div className="flex w-6 mr-6"></div>
        </div>
        {topicsDict[category].map((topic, index) => (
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

return (
    // conditional rendering
    selectedTopic ? (
        // <ChatProvider>
            <ControllerSocket taskbar={true} />
        // </ChatProvider>
    ) : (
        <OptionMenu title={t("Focus")} content={category ? categoryPage(category) : categories()} />
    )
);
};

export default Focus;
