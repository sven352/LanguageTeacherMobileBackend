import React, { useEffect, useState } from "react";
import { BrowserRouter as Router } from "react-router-dom";
import AuthService from "./services/AuthService";
import { User } from "./types/UserType";
import Navbar from "./components/NavBar";
import AppRoutes from "./components/AppRoutes";
import { UserContext } from "./context/UserContext";
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | undefined>(undefined);

  useEffect(() => {
    const user = AuthService.getCurrentUser();
    if (user) {
      setCurrentUser(user);
    }
  }, []);

  const logOut = () => {
    AuthService.logout();
    setCurrentUser(undefined);
  };

  const handleLoginSuccess = () => {
    setCurrentUser(AuthService.getCurrentUser() ?? undefined);
  };

  const showModeratorBoard =
    currentUser?.roles?.includes("ROLE_MODERATOR") ?? false;
  const showAdminBoard = currentUser?.roles?.includes("ROLE_ADMIN") ?? false;

  return (
    <Router>
      <UserContext.Provider
        value={{
          currentUser,
          setCurrentUser,
          showModeratorBoard,
          showAdminBoard,
          logOut,
          handleLoginSuccess,
        }}>
        <Navbar />
        <AppRoutes />
      </UserContext.Provider>
    </Router>
  );
};

export default App;
