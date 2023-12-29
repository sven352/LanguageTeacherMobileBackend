import React, { useContext } from "react";
import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import Login from "./Login";
import Register from "./Register";
// import ControllerWebsocket from "./ControllerWebsocket";
import ControllerSocket from "./ControllerSocket";
import Profile from "./Profile";
// import { SocketContext, socket } from "../context/socket";
// import BoardUser from "./BoardUser";
// import BoardModerator from "./BoardModerator";
// import BoardAdmin from "./BoardAdmin";
import { UserContext } from "../context/user";

const AppRoutes: React.FC = () => {
  const { handleLoginSuccess } = useContext(UserContext);

  return (
    <Routes>
      <Route path="/" element={<Login onLoginSuccess={handleLoginSuccess} />} />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            {/* <SocketContext.Provider value={socket}> */}
            <ControllerSocket />
            {/* </SocketContext.Provider> */}
          </ProtectedRoute>
        }
      />
      <Route
        path="/login"
        element={<Login onLoginSuccess={handleLoginSuccess} />}
      />
      <Route path="/register" element={<Register />} />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      {/* <Route
        path="/user"
        element={
          <ProtectedRoute>
            <BoardUser />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mod"
        element={
          <ProtectedRoute>
            <BoardModerator />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <BoardAdmin />
          </ProtectedRoute>
        }
      /> */}
    </Routes>
  );
};

export default AppRoutes;
