import React, { useContext, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { UserContext } from "../context/user";
import AuthService from "../services/AuthService";
import axios from "axios";
import { REST_URL } from "../config";
import { verify } from "crypto";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { currentUser, setCurrentUser, logOut } = useContext(UserContext);
  const [isVerified, setIsVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  const verifyToken = async (token: string | undefined, emailVerified: boolean | undefined) => {

    if (!token || !emailVerified) {
      setIsVerified(false);
      setIsLoading(false);
      console.log("no token");
      return;
    }
    try {
      const response = await axios.get(`${REST_URL}health`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      // console.log("/health response:", response);
      // If verification is successful
      setIsVerified(true);
    } catch (error) {
      // If verification fails
      console.error("Token verification failed", error);
      setIsVerified(false);
      AuthService.logout();
      setCurrentUser(undefined);
      // return <Navigate to="/login" replace />;
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    verifyToken(currentUser?.accessToken, currentUser?.emailVerified);
  }, [currentUser?.accessToken]);
  
  if (isLoading) {
    // console.log("loading");
    return <div></div>;
  }
  if (!isVerified) {
    console.log("not verified");
    return <Navigate to="/login" />;
  }
  return <>{children}</>
};

export default ProtectedRoute;
