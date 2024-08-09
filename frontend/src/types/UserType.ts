interface IUser {
  id?: any | null;
  username?: string | null;
  email?: string;
  password?: string;
  roles?: Array<string>;
}

interface User {
  _id?: any | null;
  username: string;
  email: string;
  emailVerified?: boolean;
  password?: string;
  roles?: Array<string>;
  accessToken?: string;
  provider?: string;
  // role?: string;
  // Add other relevant fields for your user
}

export type { IUser, User };
