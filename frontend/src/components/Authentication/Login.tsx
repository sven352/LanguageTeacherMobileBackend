import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { Formik, Field, Form, ErrorMessage } from "formik";
import * as Yup from "yup";
import AuthService from "../../services/AuthService";
import "../../styles/Buttons.css";
import "./Login.css";
import GoogleOAuth from "./GoogleOAuth";
interface Props {
  onLoginSuccess: () => void;
  socialLogin?: boolean;
  autofill?: { username: string; password: string };
}

const Login: React.FC<Props> = ({ onLoginSuccess, autofill, socialLogin=true }) => {
  const [redirect, setRedirect] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [showSocialLogin, setShowSocialLogin] = useState<boolean>(socialLogin); 

  const initialValues = {
    username: autofill?.username || "",
    password: autofill?.password || "",
  };

  const validationSchema = Yup.object().shape({
    username: Yup.string().required("This field is required!"),
    password: Yup.string().required("This field is required!"),
  });

  const handleLogin = async (formValue: {
    username: string;
    password: string;
  }) => {
    const { username, password } = formValue;
    setLoading(true);
    // console.log("Login attempt with:", formValue); // Log the form values
    setMessage("");
    try {
      await AuthService.login(username, password);
      console.log("Login successful");
      onLoginSuccess();
      setRedirect("/home");
    } catch (error: any) {
      console.error("Login error:", error); // Log any error that occurs during login
      const resMessage =
        error.response?.data?.message || error.message || error.toString();
      setMessage(resMessage);
      console.log("Error message set:", resMessage); // Log the error message set to the component state
    } finally {
      setLoading(false);
    }
  };

  if (redirect) {
    return <Navigate to={redirect} />;
  }

  return (
    <div className="card-container">
      <div className="card">
        <img
          src="//ssl.gstatic.com/accounts/ui/avatar_2x.png"
          alt="profile-img"
          className="profile-img-card"
        />

        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleLogin}>
          <Form>
            <div className="form-group">
              <label htmlFor="username" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}>Username</label>
              <Field
                name="username"
                type="text"
                className="form-control"
                id="usernameField"

              />
              <ErrorMessage
                name="username"
                component="div"
                className="alert-message"
                // className="alert alert-danger"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}>Password</label>
              <Field
                name="password"
                type="password"
                className="form-control"
                id="passwordField"
                variant="outlined"
                margin="none"
                size="small"
              />
              <ErrorMessage
                name="password"
                component="div"
                className="alert-message"
                // className="alert alert-danger"
              />
            </div>
            <div
              className="form-group"
              style={{
                fontSize: "14px",
              }}>
                <a
                  href="/forgot-password"
                  className="text-violet-400 hover:text-violet-700">
                  Forgot your password?
                </a>
            </div>
            <div className="form-group">
              <button
                type="submit"
                className="w-full btn btn-block mt-4 bg-violet-500 hover:bg-violet-600 text-white"
                disabled={loading}>
                {loading && (
                  <span className="spinner-border spinner-border-sm"></span>
                )}
                <span>Login</span>
              </button>
              {showSocialLogin &&
              <GoogleOAuth text="Continue with Google" />
    }
            </div>
            {/* Sign-up option */}
            <div
              className="form-group"
              style={{
                marginTop: "20px",
                marginBottom: "10px",
                fontSize: "14px",
              }}>
              <p className="text-center">
                Don't have an account?{" "}
                <a
                  href="/register"
                  className="text-violet-400 hover:text-violet-700">
                  Sign up
                </a>
              </p>
            </div>

            {message && (
              <div className="form-group">
                <div className="alert alert-danger" role="alert">
                  {message}
                </div>
              </div>
            )}
          </Form>
        </Formik>
      </div>
    </div>
  );
};

export default Login;

// import { Component } from "react";
// import { Navigate } from "react-router-dom";
// import { Formik, Field, Form, ErrorMessage } from "formik";
// import * as Yup from "yup";

// import AuthService from "../services/AuthService";

// type Props = {
//   onLoginSuccess: () => void;
// };

// type State = {
//   redirect: string | null;
//   username: string;
//   password: string;
//   loading: boolean;
//   message: string;
// };

// export default class Login extends Component<Props, State> {
//   constructor(props: Props) {
//     super(props);
//     this.handleLogin = this.handleLogin.bind(this);

//     this.state = {
//       redirect: null,
//       username: "",
//       password: "",
//       loading: false,
//       message: "",
//     };
//   }

//   validationSchema() {
//     return Yup.object().shape({
//       username: Yup.string().required("This field is required!"),
//       password: Yup.string().required("This field is required!"),
//     });
//   }

//   handleLogin(formValue: { username: string; password: string }) {
//     const { username, password } = formValue;
//     this.setState({
//       message: "",
//       loading: true,
//     });

//     AuthService.login(username, password).then(
//       () => {
//         this.props.onLoginSuccess();
//         this.setState({
//           redirect: "/home",
//         });
//       },
//       (error) => {
//         const resMessage =
//           (error.response &&
//             error.response.data &&
//             error.response.data.message) ||
//           error.message ||
//           error.toString();

//         this.setState({
//           loading: false,
//           message: resMessage,
//         });
//       }
//     );
//   }

//   render() {
//     if (this.state.redirect) {
//       return <Navigate to={this.state.redirect} />;
//     }

//     const { loading, message } = this.state;

//     const initialValues = {
//       username: "",
//       password: "",
//     };

//     return (
//       <div className="col-md-12">
//         <div className="card card-container">
//           <img
//             src="//ssl.gstatic.com/accounts/ui/avatar_2x.png"
//             alt="profile-img"
//             className="profile-img-card"
//           />

//           <Formik
//             initialValues={initialValues}
//             validationSchema={this.validationSchema}
//             onSubmit={this.handleLogin}>
//             <Form>
//               <div className="form-group">
//                 <label htmlFor="username">Username</label>
//                 <Field name="username" type="text" className="form-control" />
//                 <ErrorMessage
//                   name="username"
//                   component="div"
//                   className="alert alert-danger"
//                 />
//               </div>

//               <div className="form-group">
//                 <label htmlFor="password">Password</label>
//                 <Field
//                   name="password"
//                   type="password"
//                   className="form-control"
//                 />
//                 <ErrorMessage
//                   name="password"
//                   component="div"
//                   className="alert alert-danger"
//                 />
//               </div>

//               <div className="form-group">
//                 <button
//                   type="submit"
//                   className="btn btn-primary btn-block"
//                   disabled={loading}>
//                   {loading && (
//                     <span className="spinner-border spinner-border-sm"></span>
//                   )}
//                   <span>Login</span>
//                 </button>
//               </div>

//               {message && (
//                 <div className="form-group">
//                   <div className="alert alert-danger" role="alert">
//                     {message}
//                   </div>
//                 </div>
//               )}
//             </Form>
//           </Formik>
//         </div>
//       </div>
//     );
//   }
// }
