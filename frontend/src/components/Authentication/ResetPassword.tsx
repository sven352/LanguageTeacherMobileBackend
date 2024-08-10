import React, { useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { Formik, Field, Form, ErrorMessage } from "formik";
import * as Yup from "yup";
import AuthService from "../../services/AuthService";
import "../../styles/Buttons.css";
import "./Login.css";
import { t } from "i18next";
import Login from "./Login";

interface Props {
    onLoginSuccess: () => void;
  }

const ResetPassword: React.FC<Props> = ({ onLoginSuccess }) => {

const { token } = useParams();

  const [redirect, setRedirect] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [successful, setSuccessful] = useState(false);
  const [tryResend, setTryResend] = useState(false);
  const [message, setMessage] = useState<string>("");
  const [autoUsername, setAutoUsername] = useState<string>("");
  const [autoPassword, setAutoPassword] = useState<string>("");

  const initialValues = {
    password: "",
  };

  const validationSchema = Yup.object().shape({
    password: Yup.string().required("This field is required!"),
  });

  if (redirect) {
    return <Navigate to={redirect} />;
  }

  const handleRetry = () => {
    console.log("Retry");
    setRedirect("/forgot-password");
  }

  const handleSubmit = async (formValues: any) => {
    try {
      console.log()
      if (!token) {
        setMessage("Invalid reset link.");
        setSuccessful(false);
        return;
    }
      const response = await AuthService.resetPassword(formValues.password, token);
      if (response.status === 200) {
        setMessage("Password reset successful");
        setSuccessful(true);
        const { username, email } = response.data;
        setAutoUsername(username);
        setAutoPassword(formValues.password);
      } else {
        setMessage("Failed to reset password. The link may be invalid or expired.");
        setSuccessful(false);
      }
    } catch (error) {
      console.log("Reset password error: ", error);
      setMessage("Failed to reset password. Please try again later");
      setSuccessful(false);
      setTryResend(true);

    }
  }

  return (
    <div className="card-container">
        {(!successful && !tryResend) &&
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
                            Enter your new password below.
                        </p>
                        </div>            
                        <div className="form-group">
                        <label htmlFor="password" style={{marginBottom: "2px", marginLeft: "2px", fontSize: "14px"}}
                        >New password</label>
                        <Field
                            name="password"
                            type="password"
                            className="form-control"
                        />
                        <ErrorMessage
                            name="password"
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
                    </Form>
                    </Formik>
                </div>
        }
        {(!successful && tryResend) &&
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
                        <div>
                    <p style={{fontSize: "14px", maxWidth: "350px", marginBottom: "16px", marginTop: "16px"}}>
                        Your password reset link has expired or is invalid.
                    </p>     
                    </div>              
                    < button 
                        type="button"
                        className="w-full btn btn-block mt-4 bg-violet-500 hover:bg-violet-600 text-white"
                        onClick={handleRetry}>
                        <span>Try Again</span>
                    </button>
                    </div>
}
            {successful && 
    <Login onLoginSuccess={onLoginSuccess} socialLogin={false} autofill={{"username": autoUsername, "password": autoPassword}}/>
    }
    </div>  
  );
};

export default ResetPassword
