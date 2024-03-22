import React, { useEffect, useState } from "react";
import { BrowserRouter as Router, Navigate } from "react-router-dom";
import AuthService from "./services/AuthService";
import { User } from "./types/UserType";
import Navbar from "./components/NavBar/NavBar";
import AppRoutes from "./components/AppRoutes";
import { UserContext } from "./context/user";
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";

const App: React.FC = () => {
  // initialize currentUser with undefined to indicate that the user is not logged in
  const [currentUser, setCurrentUser] = useState<User | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // set currentUser to the user stored in the local storage if it exists
    const user = AuthService.getCurrentUser();
    if (user) {
      setCurrentUser(user);
    }
    setIsLoading(false);
  }, []);

  const logOut = () => {
    AuthService.logout();
    setCurrentUser(undefined);
  };

  const handleLoginSuccess = () => {
    setCurrentUser(AuthService.getCurrentUser() ?? undefined);
    window.location.href = "/home";
  };

  const showModeratorBoard =
    currentUser?.roles?.includes("ROLE_MODERATOR") ?? false;
  const showAdminBoard = currentUser?.roles?.includes("ROLE_ADMIN") ?? false;

  if (isLoading) {
    return <div>Loading...</div>;
  }
  return (
    <Router>
      <UserContext.Provider
        value={{
          currentUser,
          setCurrentUser,
          firstLanguage: "de",
          studyLanguage: "en",
          showModeratorBoard,
          showAdminBoard,
          logOut,
          handleLoginSuccess,
        }}>
        <div className="flex-col h-screen">
          {/* <div className="flex-1 overflow-y-auto"> */}
          <AppRoutes />
          {/* </div> */}
        </div>
      </UserContext.Provider>
    </Router>
  );
};

export default App;
