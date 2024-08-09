import React, { useEffect, useState, Suspense } from "react";
import { useTranslation } from "react-i18next";
import "./i18n";
import i18n from "i18next";
import { BrowserRouter as Router, Navigate } from "react-router-dom";
import AuthService from "./services/AuthService";
import { User } from "./types/UserType";
import Navbar from "./components/NavBar/NavBar";
import AppRoutes from "./components/AppRoutes";
import { UserContext } from "./context/user";
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";
import { useNavigate } from 'react-router-dom';
import { AppSettingsContext, Languages, Themes } from "./context/settings";

const App: React.FC = () => { 
  return (
    <Router>
      <AppContent />
    </Router>
  );
};

const AppContent: React.FC = () => {
  // initialize currentUser with undefined to indicate that the user is not logged in
  const [currentUser, setCurrentUser] = useState<User | undefined>(undefined);
  const [studyLanguage, setStudyLanguage] = useState(Languages.fr);
  const [uiLanguage, setUiLanguage] = useState(Languages.de);
  // i18n.changeLanguage(uiLanguage);

  const [uiTheme, setUiTheme] = useState(Themes.light);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    // Change language only when uiLanguage changes
    i18n.changeLanguage(uiLanguage);
  }, [uiLanguage]); 
  useEffect(() => {
    // set currentUser to the user stored in the local storage if it exists
    const user = AuthService.getCurrentUser();
    if (user) {
      setCurrentUser(user);
    }
    setIsLoading(false);
  }, []);

  // Effect to listen for changes in local storage
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'user') {
        const updatedUser = AuthService.getCurrentUser();
        if (updatedUser) {
          console.log("User updated in local storage");
          setCurrentUser(updatedUser);
        } else {
          console.log("User removed from local storage");
          setCurrentUser(undefined);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    // Cleanup the event listener on component unmount
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);  

  const logOut = () => {
    AuthService.logout();
    setCurrentUser(undefined);
  };

  const handleLoginSuccess = () => {
    setCurrentUser(AuthService.getCurrentUser() ?? undefined);
    navigate("/home");
  };

  const showModeratorBoard =
    currentUser?.roles?.includes("ROLE_MODERATOR") ?? false;
  const showAdminBoard = currentUser?.roles?.includes("ROLE_ADMIN") ?? false;

  if (isLoading) {
    return <div></div>;
  }
  return (
    // <div style={{height:"100%"}}>
      <Suspense fallback={<div>Loading...</div>}>
        <UserContext.Provider
          value={{
            currentUser,
            setCurrentUser,
            firstLanguage: "de",
            studyLanguage: "us",
            showModeratorBoard,
            showAdminBoard,
            logOut,
            handleLoginSuccess,
          }}>
            <AppSettingsContext.Provider
              value={{
                studyLanguage,
                uiLanguage,
                uiTheme,
                setStudyLanguage,
                setUiLanguage,
                setUiTheme,
              }}>
          <div className="app">
            {/* <div className="flex-1 overflow-y-auto"> */}
            <AppRoutes />
            {/* </div> */}
          </div>
          </AppSettingsContext.Provider>
        </UserContext.Provider>
      </Suspense>
      // </div>
  );
};

export default App;