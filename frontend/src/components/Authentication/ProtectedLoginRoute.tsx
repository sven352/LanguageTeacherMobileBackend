import { createContext, useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import axios from "axios";
import { REST_URL } from "../../config";
import { verify } from "crypto";

interface MasterPasswordContextType {
    hasMasterPassword: boolean;
    setHasMasterPassword: React.Dispatch<React.SetStateAction<boolean>>;
}

const MasterPasswordContext = createContext<MasterPasswordContextType>(
    {} as MasterPasswordContextType
);

interface ProtectedLoginRouteProps {
        children: React.ReactNode;
    }
  
  const ProtectedLoginRoute: React.FC<ProtectedLoginRouteProps> = ({ children }) => {
    const [isVerified, setIsVerified] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const verifyPassword = async (preLoginToken: string | null) => {
        if (!preLoginToken) {
            setIsVerified(false);
            setIsLoading(false);
            return;
        }
        try {
            const response = await axios.post(`${REST_URL}verify-prelogintoken`, {preLoginToken});
            setIsVerified(true);
        } catch (error) {
            console.error("Master password verification failed", error);
            setIsVerified(false);
            setIsLoading(false);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        verifyPassword(localStorage.getItem("preLoginToken"));
    }, []);


    if (isLoading) {
        return <div></div>;
    }

    if (!isVerified) {
        return <Navigate to="/prelogin" />;
    }


    return <>{children}</>
  }

  export default ProtectedLoginRoute;