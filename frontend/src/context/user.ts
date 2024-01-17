import { createContext } from "react";
import { User } from "../types/UserType";

interface UserContextType {
  currentUser: User | undefined;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | undefined>>;
  firstLanguage: string; //"fr" |  "en" | "es" | "de" | "it" | "pt";
  studyLanguage: string;
  showModeratorBoard: boolean;
  showAdminBoard: boolean;
  logOut: () => void;
  handleLoginSuccess: () => void;
}

export const UserContext = createContext<UserContextType>(
  {} as UserContextType
);
