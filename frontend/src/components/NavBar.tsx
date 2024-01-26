import React, { useContext, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { UserContext } from "../context/user";
import Modal from "./Modal";
import axios from "axios";
import { REST_URL } from "../config";
import Authservice from "../services/AuthService";
import { Navigate } from "react-router-dom";

// import NavBar.css
import "../styles/NavBar.css";

const Navbar: React.FC = () => {
  const {
    currentUser,
    setCurrentUser,
    showModeratorBoard,
    showAdminBoard,
    logOut,
  } = useContext(UserContext);

  const location = useLocation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState("");
  const [editableContent, setEditableContent] = useState(""); // New state for editable text
  const navigate = useNavigate();

  // const REST_URL = "http://localhost:8000/";
  const handleModalOpen = async () => {
    try {
      const response = await axios.get(`${REST_URL}getPrompt`, {
        headers: {
          Authorization: `Bearer ${currentUser?.accessToken}`,
        },
      });

      // Axios automatically checks for a successful response (status 2xx)
      const data = response.data;
      console.log(data[0]["content"]);

      // Assuming data contains the text you want to display
      setModalContent(data[0]["content"]); // You need to define this state variable
      setEditableContent(data[0]["content"]); // Set editable content
      setIsModalOpen(true);
    } catch (error) {
      Authservice.logout();
      setCurrentUser(undefined);
      // console.error("Error fetching settings", error);
      // // Handle the error gracefully, e.g., display an error message to the user
      // // or set a default value for modalContent.
      // setModalContent("An error occurred while fetching settings.");
      // setIsModalOpen(true);
      return <Navigate to="/login" replace />;
    }
  };

  // Function to save the edited text
  const handleSave = async () => {
    try {
      await axios.put(`${REST_URL}savePrompt`, { content: editableContent });
      setIsModalOpen(false);
    } catch (error) {
      console.error("Error saving changes", error);
    }
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
  };

  return (
    <>
      <nav className="relative fixed-top  flex justify-between items-center w-full p-7 bg-violet-700 text-white font-bold shadow">
        <div className="navbar-nav mr-auto">
          {/* Arrow that goes back to home page */}

          <div className="nav-item">
            <Link to={"/home"} className="nav-link">
              <svg
                viewBox="0 0 1024 1024"
                fill="currentColor"
                height="3em"
                width="3em"
              >
                <path d="M904 160H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8zm0 624H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8zm0-312H120c-4.4 0-8 3.6-8 8v64c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-64c0-4.4-3.6-8-8-8z" />
              </svg>
            </Link>
          </div>

          {location.pathname !== "/home" && (
            <li
              className="nav-item"
              onClick={() => navigate(-1)}
              style={{ cursor: "pointer" }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
                />
              </svg>
            </li>
          )}

          {showModeratorBoard && (
            <li className="nav-item">
              <Link to={"/mod"} className="nav-link">
                Moderator Board
              </Link>
            </li>
          )}
          {showAdminBoard && (
            <li className="nav-item">
              <Link to={"/admin"} className="nav-link">
                Admin Board
              </Link>
            </li>
          )}
        </div>

        {currentUser ? (
          <div className="flex items-center">
            {/* Flex container for the links */}

            <div className="nav-item">
              <Link to={"/chat"} className="nav-link">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  strokeWidth={1.5}
                  className="w-6 h-6"
                >
                  <path d="M17.5 15.5c0 1.11-.89 2-2 2s-2-.89-2-2 .9-2 2-2 2 .9 2 2m-9-2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.89 2-2-.89-2-2-2M23 15v3c0 .55-.45 1-1 1h-1v1c0 1.11-.89 2-2 2H5a2 2 0 01-2-2v-1H2c-.55 0-1-.45-1-1v-3c0-.55.45-1 1-1h1c0-3.87 3.13-7 7-7h1V5.73c-.6-.34-1-.99-1-1.73 0-1.1.9-2 2-2s2 .9 2 2c0 .74-.4 1.39-1 1.73V7h1c3.87 0 7 3.13 7 7h1c.55 0 1 .45 1 1m-2 1h-2v-2c0-2.76-2.24-5-5-5h-4c-2.76 0-5 2.24-5 5v2H3v1h2v3h14v-3h2v-1z" />
                </svg>
              </Link>
            </div>

            <div className="nav-item">
              <button
                className="nav-link flex items-center"
                onClick={handleModalOpen}
              >
                {/* Settings Icon */}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-6 h-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </button>
            </div>

            <div className="nav-item">
              <Link to={"/profile"} className="nav-link flex items-center">
                {/* Profile Icon */}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-6 h-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                  />
                </svg>
              </Link>
            </div>
            <div className="nav-item">
              <Link
                to="/login"
                className="nav-link flex items-center"
                onClick={logOut}
              >
                LogOut
              </Link>
            </div>
          </div>
        ) : (
          <div className="navbar-nav ml-auto flex items-center">
            {/* Flex container for the links */}
            <div className="nav-item">
              <Link to={"/login"} className="nav-link">
                Login
              </Link>
            </div>
            <div className="nav-item">
              <Link to={"/register"} className="nav-link">
                Sign Up
              </Link>
            </div>
          </div>
        )}
      </nav>

      <Modal
        open={isModalOpen}
        onClose={handleModalClose}
        onSave={handleSave}
        editableContent={editableContent}
        setEditableContent={setEditableContent}
      ></Modal>
    </>
  );
};

export default Navbar;
