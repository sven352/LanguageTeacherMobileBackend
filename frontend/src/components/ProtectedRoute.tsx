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

  const verifyToken = async (token: string | undefined) => {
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
      setIsVerified(false);
      AuthService.logout();
      setCurrentUser(undefined);
      // return <Navigate to="/login" replace />;
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      await verifyToken(currentUser?.accessToken);
    };
    fetchData();
  }, [currentUser, location]);

  if (isLoading) {
    // console.log("loading");
    return <div></div>;
  }
  if (!isVerified) {
    console.log("not verified");
    return <Navigate to="/login" />;
  }
  if (isVerified && !isLoading) {
    // console.log("verified and not loading");
    return <>{children}</>;
  }
};

export default ProtectedRoute;
