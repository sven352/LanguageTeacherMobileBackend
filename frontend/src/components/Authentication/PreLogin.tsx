import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { Formik, Field, Form, ErrorMessage } from "formik";
import * as Yup from "yup";
import AuthService from "../../services/AuthService";
import "../../styles/Buttons.css";
import "./Login.css";

const PreLogin: React.FC = () => {
  const [redirect, setRedirect] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");

  const initialValues = {
    password: "",
  };

  const validationSchema = Yup.object().shape({
    password: Yup.string().required("This field is required!"),
  });

  const handleLogin = async (formValue: {
    password: string;
  }) => {
    const { password } = formValue;
    setLoading(true);
    // console.log("Login attempt with:", formValue); // Log the form values
    setMessage("");
    try {
      await AuthService.preLogin(password);
      setRedirect("/login");
    } catch (error: any) {
      const resMessage =
        error.response?.data?.message || error.message || error.toString();
      setMessage(resMessage);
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

export default PreLogin;
