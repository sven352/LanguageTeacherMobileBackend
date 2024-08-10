import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AiFillGoogleCircle } from "react-icons/ai";
import AuthService from "../../services/AuthService";
// import { REST_URL } from "../../config";
import axios from "axios";
import { REST_URL } from "../../config";

interface GoogleOAuthProps {
  text: string;
}

const handleGoogleClick = async () => {
  window.location.href = `${REST_URL}auth/google`;
  // window.open(`${REST_URL}auth/google`, "_blank", "width=500,height=600");
};
const GoogleOAuth: React.FC<GoogleOAuthProps> = ({ text }) => {
  // const navigate = useNavigate();
  return (
    <button
      type="button"
      className="flex flex-row items-center justify-center w-full btn btn-block mt-2 bg-violet-300 hover:bg-violet-600 text-white"
      onClick={handleGoogleClick}>
      <AiFillGoogleCircle size={24} className="mr-2" />
      <span>{text}</span>
    </button>
  );
};
export default GoogleOAuth;
