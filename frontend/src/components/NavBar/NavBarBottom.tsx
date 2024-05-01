import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import Paper from "@mui/material/Paper";
import "./NavBarBottom.css";

const NavBarBottom = () => {
  const location = useLocation();
  const [value, setValue] = React.useState(location.pathname);
  const iconSize = "32";

  useEffect(() => {
    setValue(location.pathname);
    // console.log(location.pathname);
  }, [location]);

  const isActive = (path: string) => {
    const active = value === path ? "active" : "";
    return active;
  };
  // div containing the nav bar elements home, study, focus, chat, settings
  return (
    // <Paper sx={{position: 'fixed', bottom: 0, left: 0, background: "rgba(100,100,100, 0.5)" }} elevation={3}>
    <div className="nav-bar">
      <div className="bar-container">
        <Link to={"/home"} className={`bar-item ${isActive("/home")}`}>
          <div className="bar-icon-container">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              width={iconSize}
              height={iconSize}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
              />
            </svg>
          </div>
        </Link>
        <Link to={"/practice"} className={`bar-item ${isActive("/practice")}`}>
          <div className="bar-icon-container">
            <svg
              fill="currentColor"
              width="40"
              height="40"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g id="Dumbbell">
                <path d="M21.435,11.5h-.38V8.12a1.626,1.626,0,0,0-1.62-1.62h-.63V6.12a1.625,1.625,0,0,0-3.25,0V11.5H8.445V6.12a1.625,1.625,0,0,0-3.25,0V6.5h-.63a1.62,1.62,0,0,0-1.62,1.62V11.5h-.38a.5.5,0,1,0,0,1h.38v3.37a1.622,1.622,0,0,0,1.62,1.63H5.2v.37a1.625,1.625,0,1,0,3.25,0V12.5h7.11v5.37a1.625,1.625,0,1,0,3.25,0V17.5h.63a1.628,1.628,0,0,0,1.62-1.63V12.5h.38a.5.5,0,1,0,0-1ZM5.2,16.5h-.63a.625.625,0,0,1-.62-.63V8.12a.623.623,0,0,1,.62-.62H5.2Zm2.25,1.37a.634.634,0,0,1-.63.63.625.625,0,0,1-.62-.63V6.12a.623.623,0,0,1,.62-.62.632.632,0,0,1,.63.62Zm10.36,0a.625.625,0,1,1-1.25,0V6.12a.625.625,0,0,1,1.25,0Zm2.25-2a.625.625,0,0,1-.62.63h-.63v-9h.63a.623.623,0,0,1,.62.62Z" />
              </g>
            </svg>
          </div>
        </Link>
        <Link to={"/fokus"} className={`bar-item ${isActive("/fokus")}`}>
          <div className="bar-icon-container">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              width={iconSize}
              height={iconSize}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5"
              />
            </svg>
          </div>
        </Link>
        <Link to={"/chat"} className={`bar-item ${isActive("/chat")}`}>
          <div className="bar-icon-container">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              width={iconSize}
              height={iconSize}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155"
              />
            </svg>
          </div>
        </Link>
        <Link to={"/profile"} className={`bar-item ${isActive("/settings")}`}>
          <div className="bar-icon-container">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={iconSize}
              height={iconSize}
              fill="currentColor"
              viewBox="0 0 16 16"
            >
              <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z" />
            </svg>
          </div>
        </Link>
      </div>
    </div>
  );
};

export default NavBarBottom;

// https://heroicons.com/
// https://icons.getbootstrap.com/icons/house-fill/
//https://icons.getbootstrap.com/icons/heart-fill/
// https://icons.getbootstrap.com/icons/hand-thumbs-up-fill/
// https://icons.getbootstrap.com/icons/arrow-left-circle/
// https://icons.getbootstrap.com/icons/award-fill/
// https://icons.getbootstrap.com/icons/bookmark-fill/
// https://icons.getbootstrap.com/icons/chat-dots-fill/
// https://icons.getbootstrap.com/icons/check-circle-fill/
// https://icons.getbootstrap.com/icons/fire/
// https://icons.getbootstrap.com/icons/gear-fill/
// https://icons.getbootstrap.com/icons/incognito/
// https://icons.getbootstrap.com/icons/info-circle-fill/
// https://icons.getbootstrap.com/icons/magic/
// https://icons.getbootstrap.com/icons/mic-fill/
// https://icons.getbootstrap.com/icons/mic-mute-fill/
// https://icons.getbootstrap.com/icons/mortarboard-fill/
// https://icons.getbootstrap.com/icons/person-fill/
// https://icons.getbootstrap.com/icons/pause-circle/
// https://icons.getbootstrap.com/icons/play-circle/
// https://icons.getbootstrap.com/icons/plus-circle-fill/
// https://icons.getbootstrap.com/icons/rocket-fill/
// https://icons.getbootstrap.com/icons/sliders/
// https://icons.getbootstrap.com/icons/trash3/
// https://icons.getbootstrap.com/icons/translate/
