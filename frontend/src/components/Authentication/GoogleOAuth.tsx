import React from "react";
import { AiFillGoogleCircle } from "react-icons/ai";
import { REST_URL } from "../../config";
import axios from "axios";

const handleGoogleClick = () => {
  const url = `${REST_URL}auth/google`;
  window.location.href = url;
};
const GoogleOAuth = () => {
  return (
    <button
      type="button"
      className="flex flex-row items-center justify-center w-full btn btn-block mt-2 bg-violet-300 hover:bg-violet-600 text-white"
      onClick={handleGoogleClick}>
      <AiFillGoogleCircle size={16} className="mr-2" />
      <span>Continue with Google</span>
    </button>
  );
};
export default GoogleOAuth;
