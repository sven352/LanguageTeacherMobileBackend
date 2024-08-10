import axios from "axios";
import { User } from "../types/UserType";
import { REST_URL } from "../config";


class AuthService {
  async login(username: string, password: string) {
    try {
      const formData = new URLSearchParams();
      formData.append("username", username);
      formData.append("password", password);

      const response = await axios.post(`${REST_URL}login`, formData);
      console.log("Login response: ");
      if (response.data.accessToken) {
        const User: User = {
          _id: response.data.id,
          username: response.data.username,
          email: response.data.email,
          emailVerified: response.data.emailVerified,
          // password: response.data.password,
          roles: response.data.roles,
          accessToken: response.data.accessToken,
          provider: response.data.provider,
        };
        console.log("saving user in local starge");
        console.log("Roles", User.roles);
        // sleep
        localStorage.setItem("user", JSON.stringify(User)); //JSON.stringify(response.data));
      }
      return response.data;
    } catch (error: any) {
      console.error("Login error: ", error);
      throw error;
      //   return null;
    }
  }

  logout(): void {
    console.log("loggin out")
    localStorage.removeItem("user");
  }

  async register(user: User): Promise<any> {
    try {
      const response = await axios.post(`${REST_URL}register`, user);
      return response.data;
    } catch (error) {
      console.error("Registration error: ", error);
      throw error;
    }
  }

  async verifyEmail(token: string): Promise<any> {
    try {
      const response = await axios.post(`${REST_URL}verify-email/${token}`);
      if (response.status === 200) {
        const userFromLocalStorage = localStorage.getItem("user");
        let user = userFromLocalStorage ? JSON.parse(userFromLocalStorage) : null;
        if (user) {
          user.emailVerified = true;
          localStorage.setItem("user", JSON.stringify(user));
        }
      }
      return response;
    } catch (error) {
      console.error("Email verification error: ", error);
      throw error;
    }
  }

  async forgotPassword(email: string): Promise<any> {
    try {
      const response = await axios.post(`${REST_URL}forgot-password`, { email });
      return response;
    } catch (error) {
      console.error("Reset password error: ", error);
      throw error;
    }
  }

  async resetPassword(password: string, token: string): Promise<any> {
    try {
      const formData = new URLSearchParams();
      formData.append("password", password);
      const response = await axios.post(`${REST_URL}reset-password/${token}`, formData);
      return response;
    } catch (error) {
      console.error("Reset password error: ", error);
      throw error
    }
  }

  async preLogin(password: string): Promise<any> {
    try {
      const response = await axios.post(`${REST_URL}prelogin`, { password });
      localStorage.setItem("preLoginToken", response.data.preLoginToken);
    } catch (error) {
      console.error("Prelogin error: ", error);
      throw error;
    }
  }

  async verifyPreLoginToken(preLoginToken: string): Promise<any> {
    try {
      const response = await axios.post(`${REST_URL}verif-prelogintoken`, {preLoginToken});
      return response;
    } catch (error) {
      console.error("Prelogin token verification error: ", error);
      throw error;
    }
  }

  getCurrentUser(): User | null {
    const userStr = localStorage.getItem("user");
    if (userStr) return JSON.parse(userStr);

    return null;
  }
}

export default new AuthService();
