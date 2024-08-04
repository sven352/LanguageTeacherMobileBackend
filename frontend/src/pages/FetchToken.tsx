import axios from "axios";
import { use } from "i18next";
import { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { REST_URL } from "../config";
import { useState } from "react";
import { UserContext } from "../context/user";
import AuthService from "../services/AuthService";


const FetchToken = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {setCurrentUser} = useContext(UserContext);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            const params = new URLSearchParams(location.search);
            const sessionId = params.get("session_id");
            if (sessionId) {
                const response = await axios.get(`${REST_URL}get-token/${sessionId}`); 
                localStorage.setItem("user", JSON.stringify(response.data.user));
                setUser(response.data.user);
            }
        };

        fetchData();
    }, [navigate, location]);

    useEffect(() => {
        if (user) {
            setCurrentUser(AuthService.getCurrentUser() ?? undefined)
            navigate("/home");
        }
    }, [user, navigate]);

    return (
        <div>
        </div>
    );   
}

export default FetchToken