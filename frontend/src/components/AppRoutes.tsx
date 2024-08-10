import React, { useContext } from "react";
import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import ProtectedLoginRoute from "./Authentication/ProtectedLoginRoute";
import Login from "./Authentication/Login";
import Register from "./Authentication/Register";
import ForgotPassword from "./Authentication/ForgotPassword";
import ResetPassword from "./Authentication/ResetPassword";
// import ControllerWebsocket from "./ControllerWebsocket";
import ControllerSocket from "./chat/ControllerSocket";
import Profile from "./NavBar/Profile";
// import { SocketContext, socket } from "../context/socket";
// import BoardUser from "./BoardUser";
// import BoardModerator from "./BoardModerator";
import { UserContext } from "../context/user";
import HomePage from "../pages/HomePage";
import Practice from "../pages/Practice";
import Focus from "../pages/Focus";
import StudyPlan from "../pages/StudyPlan";
import Vocabulary from "../pages/Vocabulary";
import Speaking from "../pages/Speaking";
import Grammarly from "../pages/Grammarly";
import FlashcardPage from "../pages/Flashcards";
import NavbarBottom from "./NavBar/NavBarBottom";
import Roleplay from "./roleplay/RolePlay";
import { ChatProvider } from "../context/chatContext";
import SpokenRepetition from "./Practice/SpokenRepetition";
import WordMatching from "./Practice/WordMatching";
import ClozeGame from "./Practice/ClozeGame";
import ErrorBoundary from "./ErrorBoundary";
import FetchToken from "../pages/FetchToken";
import EmailVerification from "./Authentication/EmailVerification";
import PreLogin from "./Authentication/PreLogin";
const AppRoutes: React.FC = () => {
  const { handleLoginSuccess } = useContext(UserContext);

  return (
    <ErrorBoundary>
      <Routes>
        <Route
          path="/"
          element={<Login onLoginSuccess={handleLoginSuccess}  />}
        />

        <Route
          path="/home"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              {/* <Navbar /> */}
              {/* <NavbarTop /> */}
              <div className="overview-container">
                <NavbarBottom />
                <HomePage />
              </div>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />

        <Route
          path="/practice"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <div className="overview-container">
                <NavbarBottom />
                <Practice />
              </div>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/roleplay"
          element={
            <ProtectedRoute>
              <ChatProvider>
              <Roleplay />
              </ChatProvider>
            </ProtectedRoute>
          }
        />  
        <Route
          path="/roleplay/:category"
          element={
            <ProtectedRoute>
              <ChatProvider>
              <Roleplay />
              </ChatProvider>
            </ProtectedRoute>
          }
        />    
        <Route
          path="/roleplay/:category/:topic"
          element={
            <ProtectedRoute>
              <ChatProvider>
              <Roleplay />
              </ChatProvider>
            </ProtectedRoute>
          }
        />                           
        <Route      
          path="/speaking"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <Speaking />
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/word-matching"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <ChatProvider>
                <div className="overview-container">
                  {/* <NavbarBottom /> */}
                  <WordMatching />
                </div>
              </ChatProvider>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/cloze-game"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <ChatProvider>
                <div className="overview-container">
                  {/* <NavbarBottom /> */}
                  <ClozeGame />
                </div>
              </ChatProvider>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/spoken-repetition"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <ChatProvider>
                <div className="overview-container">
                  {/* <NavbarBottom /> */}
                  <SpokenRepetition />
                </div>
              </ChatProvider>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />        
        <Route
          path="/focus"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <div className="overview-container">
                <NavbarBottom />
                <Focus />
              </div>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/vocabulary"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <Vocabulary />
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/grammarly"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <Grammarly />
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/studyplan"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <StudyPlan />
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/flashcard"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <FlashcardPage />
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              {/* <SocketContext.Provider value={socket}> */}
              <ChatProvider>
                <div className="overview-container">
                  {/* <NavbarBottom /> */}
                  <ControllerSocket taskbar={false} />
                </div>
              </ChatProvider>
              {/* </SocketContext.Provider> */}
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={
          <ProtectedLoginRoute>
            <Login onLoginSuccess={handleLoginSuccess} />
          </ProtectedLoginRoute>
          }/>
        <Route path="/register" element={
          <ProtectedLoginRoute>
            <Register />
          </ProtectedLoginRoute>
          } />
        <Route path="/forgot-password" element={
          <ProtectedLoginRoute>
            <ForgotPassword />
          </ProtectedLoginRoute>
          } />
        <Route path="fetch-token" element={<FetchToken />} />        
        <Route path="/reset-password/:token" element={<ResetPassword onLoginSuccess={handleLoginSuccess} />} />
        <Route path="/verify-email/:token" element={<EmailVerification />} />
        <Route path="/prelogin" element={<PreLogin/>}/>
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
      </Routes>
    </ErrorBoundary>
  );
};

export default AppRoutes;
