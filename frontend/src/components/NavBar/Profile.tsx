import React, { useState, useEffect, useContext } from "react";
import { Navigate } from "react-router-dom";
import AuthService from "../../services/AuthService";
import { User } from "../../types/UserType";
import { UserContext } from "../../context/user";

const Profile: React.FC = () => {
  const [redirect, setRedirect] = useState<string | null>(null);
  const [userReady, setUserReady] = useState<boolean>(false);
  //   const [currentUser, setCurrentUser] = useState<User & { accessToken: string }>({ accessToken: "" });
  // const [currentUser, setCurrentUser] = useState<User>({
  //   id: "",
  //   username: "",
  //   email: "",
  //   password: "",
  //   accessToken: "",
  // });
  const { currentUser, setCurrentUser } = useContext(UserContext);

  useEffect(() => {
    // const user = AuthService.getCurrentUser();
    // console.log(user);
    if (!currentUser) {
      setRedirect("/login");
    } else {
      //   setCurrentUser(user);
      // setCurrentUser(user);
      setUserReady(true);
    }
    // TODO: user does not need to be checket as this already happens in ProtectedRoute.tsx. Instead just set userReady to true
    // check how currentUser should be set (use context correctly) --> same for other routes, e.g /chat?
    // currentUser is probably not set ofter login --> check if this is the case
    // What happens if token expires? --> check if user is logged out automatically
  }, []);

  if (redirect) {
    return <Navigate to={redirect} />;
  }

  return (
    <div className="container">
      {userReady && (
        <div>
          <header className="jumbotron">
            <h3>
              <strong>{currentUser?.username}</strong> Profile
            </h3>
          </header>
          <p>
            <strong>Token:</strong> {currentUser?.accessToken?.substring(0, 20)}{" "}
            ...
            {currentUser?.accessToken?.substr(
              currentUser?.accessToken.length - 20
            )}
          </p>
          <p>
            <strong>Id:</strong> {currentUser?.id}
          </p>
          <p>
            <strong>Email:</strong> {currentUser?.email}
          </p>
          <strong>Authorities:</strong>
          <ul>
            {/* {currentUser.roles &&
              currentUser.roles.map((role, index) => (
                <li key={index}>{role}</li>
              ))} */}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Profile;
