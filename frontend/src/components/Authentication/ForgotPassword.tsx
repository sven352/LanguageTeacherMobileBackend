import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { Formik, Field, Form, ErrorMessage } from "formik";
import * as Yup from "yup";
import AuthService from "../../services/AuthService";
import "../../styles/Buttons.css";
import "./Login.css";


const ForgotPassword: React.FC = () => {
  const [redirect, setRedirect] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [successful, setSuccessful] = useState(false);
  const [message, setMessage] = useState<string>("");

  const initialValues = {
    email: "",
  };

  const validationSchema = Yup.object().shape({
    email: Yup.string()
    .email("This is not a valid email.")
    .required("This field is required!"),
  });

  if (redirect) {
    return <Navigate to={redirect} />;
  }

  const handleSubmit = async (formValues: any) => {
    try {
      console.log()
      const response = await AuthService.forgotPassword(formValues.email);
      console.log("response: ", response);
      console.log("response status: ", response.status);
      console.log("response data: ", response.data);
      console.log("response data error: ", response.data.error);
      if (response.status === 200) {
        setMessage("Check your mail for reset link");
        setSuccessful(true);
      } else if (response.data.error === "User not found") {
        setMessage("This email is not registered. Create an account.");
        setSuccessful(false);
      } else if (response.data.error === "Error sending email") {
        setMessage("Failed to send reset link. Please try again later.");
        setSuccessful(false);
      } else if (response.data.error.includes("This email is linked to")) {
        setMessage(response.data.error);
        setSuccessful(false);
      } else {
        setMessage("Failed to reset password. The link may be invalid or expired.");
        setSuccessful(false);
      }
    } catch (error) {
      console.log("Reset password error: ", error);
      setMessage("Failed to reset password. Please try again later");
      setSuccessful(false);
    }
  }

  return (
    <div className="card-container">
      <div className="card">
        <h1 
            className="text-violet-700"
            style={{
                marginTop: "20px",
                marginBottom: "10px",
                fontSize: "24px",
              }}>
            Reset password
        </h1>
        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}>
          <Form>
          <div
              style={{fontSize: "14px", maxWidth: "350px", marginBottom: "16px", marginTop: "16px"}}>
              <p 
            //   className="text-center"
              >
                Enter the email address associated with your account and we'll send you a link to reset your password.
              </p>
            </div>            
            <div className="form-group">
              <label htmlFor="email" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}
              >Email</label>
              <Field
                name="email"
                type="email"
                className="form-control"
              />
              <ErrorMessage
                name="email"
                component="div"
                className="alert-message"
                // className="alert alert-danger"
              />
            </div>

            <div className="form-group">
              <button
                type="submit"
                className="w-full btn btn-block mt-4 bg-violet-500 hover:bg-violet-600 text-white"
                disabled={loading}>
                {loading && (
                  <span className="spinner-border spinner-border-sm"></span>
                )}
                <span>Reset Password</span>
              </button>
            </div>         

            {message && (
              <div className="form-group">
                <div 
                 className={successful ? "alert alert-success" : "alert alert-danger"}
                  role="alert">
                  {message}
                </div>
              </div>
            )}

            <div
            //   className="form-group"
              style={{
                marginTop: "16px",
                // marginBottom: "10px",
                fontSize: "14px",
              }}>
              <p className="text-center">
                Back to{" "}
                <a
                  href="/login"
                  className="text-violet-400 hover:text-violet-700">
                  Login
                </a>
              </p>
            </div>               
          </Form>
        </Formik>
      </div>
    </div>
  );
};

export default ForgotPassword
