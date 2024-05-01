import React, { useState, useEffect, useContext } from "react";
import { Navigate } from "react-router-dom";
import AuthService from "../../services/AuthService";
import { User } from "../../types/UserType";
import { UserContext } from "../../context/user";
import { AppSettingsContext, Languages } from "../../context/settings";
import { useNavigate } from "react-router-dom";
import { Formik, Field, Form, ErrorMessage, FormikHelpers } from "formik";
import { useTranslation } from "react-i18next";
import i18n from "i18next";


const Profile: React.FC = () => {
  const { t } = useTranslation();
  const [redirect, setRedirect] = useState<string | null>(null);
  const [userReady, setUserReady] = useState<boolean>(false);
  const { currentUser, setCurrentUser, logOut } = useContext(UserContext);
  const { studyLanguage, uiLanguage, uiTheme, setUiLanguage } = useContext(AppSettingsContext);
  const navigate = useNavigate();

  const handleLanguageChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setUiLanguage(event.target.value as Languages);
    //changeLanguage i18n
    i18n.changeLanguage(event.target.value);
  };

  const iconSize = "24";
  const initialValues = {
    username: currentUser?.username ?? "",
  };

  return (
    <div className="flex flex-col w-full items-center">
      <div className="chat-navbar">
        <div className="flex w-1/3">
          <button
            onClick={() => navigate("/home")}
            className="transition-all duration-300 hover:text-red-500"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={iconSize}
              height={iconSize}
              fill="currentColor"
              viewBox="0 0 16 16"
            >
              <path
                fillRule="evenodd"
                d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0"
              />
            </svg>
          </button>
        </div>
        <div className="top-bar-heading w-1/3">{t("Profile")}</div>
        <div className="flex justify-end w-1/3">
          <button className="transition-all duration-300 hover:text-red-500 pr-4"
            onClick={logOut}
          >
            {t("Logout")}
          </button>
        </div>
      </div>
      <div className="flex flex-col flex-start content-center w-5/6 max-w-lg">
        <div className="flex flex-col justify-between w-full mt-6 p-2 border-4">
          <h1 className="font-bold">{t("Profile")}</h1>
          <p className="p-1 mt-4">{t("Username")}</p>
          <p className="border p-2">{currentUser?.username}</p>
          <p className="p-1 mt-4">{t("Email")}</p>
          <p className="border p-2">{currentUser?.email}</p>
        </div>

        <div className="flex flex-col justify-between w-full mt-6 p-2 border-4">
          <h1 className="font-bold">{t("Preferences")}</h1>
          <p className="p-1 mt-4">{t("Language")}</p>
          <select value={uiLanguage} onChange={handleLanguageChange} className="border p-2">
            <option 
            value="us">English</option>
            <option value="fr">Francais</option>
            <option value="de">Deutsch</option>
            <option value="it">Italiano</option>
            <option value="es">Espanol</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default Profile;
