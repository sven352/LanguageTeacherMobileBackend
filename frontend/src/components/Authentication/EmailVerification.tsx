import React, {useEffect, useState} from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useContext } from "react";

import AuthService from "../../services/AuthService";
import { UserContext } from "../../context/user";

const EmailVerification: React.FC<{}> = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const [message, setMessage] = useState("");
    const [isVerified, setIsVerified] = useState(false);
    const { handleLoginSuccess } = useContext(UserContext);

    useEffect(() => {
        const verifyEmail = async (token: string) => {
            try {
                const response = await AuthService.verifyEmail(token);
                console.log(response)
                if (response.status === 200) {
                    setMessage('Your email has been successfully verified!');
                    setIsVerified(true);
                    // set verified in local storage
                    handleLoginSuccess();

                } else {
                    setMessage('Failed to verify email. The link may be invalid or expired.');
                    setIsVerified(false);
                }
      
            } catch (error) {
                setMessage('Failed to verify email. The link may be invalid or expired.');
                setIsVerified(false);;
            }
        }
        if (token) {
            verifyEmail(token);
        }
    }, [token, navigate]);

    return (
        <div>
            <h1>Email Verification</h1>
            <p>{message}</p>
        </div>
    );
}

export default EmailVerification;