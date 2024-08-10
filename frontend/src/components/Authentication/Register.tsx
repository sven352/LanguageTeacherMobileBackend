import React, { useEffect, useState } from "react";
import "./Login.css";
import "../../styles/Buttons.css";
import { Formik, Field, Form, ErrorMessage } from "formik";
import * as Yup from "yup";
import AuthService from "../../services/AuthService";
import { User } from "../../types/UserType";
import { Link, Navigate } from "react-router-dom";
import GoogleOAuth from "./GoogleOAuth";

import { use } from "i18next";

const Register: React.FC = () => {
  const [successful, setSuccessful] = useState(false);
  const [message, setMessage] = useState("");

  const initialValues = {
    username: "",
    email: "",
    password: "",
    role: "",
  };

  const validationSchema = Yup.object({
    username: Yup.string()
      .min(3, "The username must be at least 3 characters long.")
      .max(20, "The username must be less than 20 characters long.")
      .required("This field is required!"),
    email: Yup.string()
      .email("This is not a valid email.")
      .required("This field is required!"),
    password: Yup.string()
      .min(6, "The password must be at least 6 characters long.")
      .max(40, "The password must be less than 40 characters long.")
      .required("This field is required!"),
  });

  const handleRegister = async (formValues: User) => {
    try {
      const response = await AuthService.register(formValues);
      console.log("response", response);
      // setMessage(`User created: ${response.username}`); // TODO: what is this?

      const { username, password } = formValues;
      if (!username || !password) {
        return;
      }
      await AuthService.login(username, password);
      setMessage(`Registration successful! Please check your email to verify your account.`);
      setSuccessful(true);      
      // const url = "/home";
      // window.location.href = url;
    } catch (error: any) {
      const resMessage =
        error.response?.data?.message || error.message || error.toString();
      setSuccessful(false);
      setMessage(resMessage);
    }
  };
  // refresh page after successful registration
  useEffect(() => {
    console.log("successful", successful);
  }, [successful]);

  return (
    <div className="card-container">
      <div className="card">
      <h1 
            className="text-violet-700"
            style={{
                marginTop: "20px",
                marginBottom: "10px",
                fontSize: "24px",
                // fontWeight: "bold",
                // color: "#4a5568",
              }}>
            Sign Up
        </h1>        
        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleRegister}>
          <Form>
            {!successful && (
              <div>
                <div className="form-group">
                  <label htmlFor="username" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}>Username</label>
                  <Field name="username" type="text" className="form-control" />
                  <ErrorMessage
                    name="username"
                    component="div"
                    className="alert-message"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="email" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}>
                    Email
                  </label>
                  <Field name="email" type="email" className="form-control" />
                  <ErrorMessage
                    name="email"
                    component="div"
                    className="alert-message"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="password" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}>Password</label>
                  <Field
                    name="password"
                    type="password"
                    className="form-control"
                  />
                  <ErrorMessage
                    name="password"
                    component="div"
                    className="alert-message"
                  />
                </div>

                <div className="form-group">
                  <button
                    type="submit"
                    className="w-full btn btn-block mt-4 bg-violet-500 hover:bg-violet-600 text-white">
                    Sign Up
                  </button>
                  <GoogleOAuth text="Continue with Google" />
                </div>
                <div
                  className="form-group"
                  style={{
                    marginTop: "20px",
                    marginBottom: "10px",
                    fontSize: "14px",
                  }}>
                  <p className="text-center">
                    Already have an account?{" "}
                    <a
                      href="/login"
                      className="text-violet-400 hover:text-violet-700">
                      Login
                    </a>
                  </p>
                </div>
              </div>
            )}

            {successful && (
              <div className="form-group">
                {/* Login Button */}
                <Link
                  to={"/login"}
                  className="w-full btn btn-block mb-4 bg-violet-500 hover:bg-violet-600 text-white">
                  Back to Login
                </Link>
              </div>
            )}

            {message && (
              <div className="form-group">
                <div
                  className={
                    successful ? "alert alert-success" : "alert alert-danger"
                  }
                  role="alert">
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

export default Register;

// import { Component } from "react";
// import { Formik, Field, Form, ErrorMessage } from "formik";
// import * as Yup from "yup";

// import AuthService from "../services/AuthService";

// type Props = {};

// type State = {
//   username: string;
//   email: string;
//   password: string;
//   role: string;
//   successful: boolean;
//   message: string;
// };

// export default class Register extends Component<Props, State> {
//   constructor(props: Props) {
//     super(props);
//     this.handleRegister = this.handleRegister.bind(this);

//     this.state = {
//       username: "",
//       email: "",
//       password: "",
//       role: "",
//       successful: false,
//       message: "",
//     };
//   }

//   validationSchema() {
//     return Yup.object().shape({
//       username: Yup.string()
//         .test(
//           "len",
//           "The username must be between 3 and 20 characters.",
//           (val: any) =>
//             val && val.toString().length >= 3 && val.toString().length <= 20
//         )
//         .required("This field is required!"),
//       email: Yup.string()
//         .email("This is not a valid email.")
//         .required("This field is required!"),
//       password: Yup.string()
//         .test(
//           "len",
//           "The password must be between 6 and 40 characters.",
//           (val: any) =>
//             val && val.toString().length >= 6 && val.toString().length <= 40
//         )
//         .required("This field is required!"),
//     });
//   }

//   handleRegister(formValue: {
//     username: string;
//     email: string;
//     password: string;
//     role: string;
//   }) {
//     const { username, email, password, role } = formValue;

//     this.setState({
//       message: "",
//       successful: false,
//     });

//     AuthService.register(username, email, password, role).then(
//       (response) => {
//         this.setState({
//           message: response.data.message,
//           successful: true,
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
//           successful: false,
//           message: resMessage,
//         });
//       }
//     );
//   }

//   render() {
//     const { successful, message } = this.state;

//     const initialValues = {
//       username: "",
//       email: "",
//       password: "",
//       role: "",
//     };

//     return (
//       <div className="col-md-12">
//         <div className="card card-container">
//           {/* <img
//             src="//ssl.gstatic.com/accounts/ui/avatar_2x.png"
//             alt="profile-img"
//             className="profile-img-card"
//           /> */}

//           <Formik
//             initialValues={initialValues}
//             validationSchema={this.validationSchema}
//             onSubmit={this.handleRegister}>
//             <Form>
//               {!successful && (
//                 <div>
//                   <div className="form-group">
//                     <label htmlFor="username"> Username </label>
//                     <Field
//                       name="username"
//                       type="text"
//                       className="form-control"
//                     />
//                     <ErrorMessage
//                       name="username"
//                       component="div"
//                       className="alert alert-danger"
//                     />
//                   </div>

//                   <div className="form-group">
//                     <label htmlFor="email"> Email </label>
//                     <Field name="email" type="email" className="form-control" />
//                     <ErrorMessage
//                       name="email"
//                       component="div"
//                       className="alert alert-danger"
//                     />
//                   </div>

//                   <div className="form-group">
//                     <label htmlFor="password"> Password </label>
//                     <Field
//                       name="password"
//                       type="password"
//                       className="form-control"
//                     />
//                     <ErrorMessage
//                       name="password"
//                       component="div"
//                       className="alert alert-danger"
//                     />
//                   </div>

//                   <div className="form-group">
//                     <button type="submit" className="btn btn-primary btn-block">
//                       Sign Up
//                     </button>
//                   </div>
//                 </div>
//               )}

//               {message && (
//                 <div className="form-group">
//                   <div
//                     className={
//                       successful ? "alert alert-success" : "alert alert-danger"
//                     }
//                     role="alert">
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
