interface IUser {
  id?: any | null;
  username?: string | null;
  email?: string;
  password?: string;
  roles?: Array<string>;
}

interface User {
  id?: any | null;
  username: string;
  email: string;
  password?: string;
  roles?: Array<string>;
  accessToken?: string;
  // role?: string;
  // Add other relevant fields for your user
}

export type { IUser, User };
