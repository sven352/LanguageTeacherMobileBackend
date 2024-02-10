import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      unique: true,
      auto: true,
    },
    username: {
      type: String,
      unique: true,
    },
    email: {
      type: String,
      unique: true,
    },
    hashedPassword: String,
    role: String,
  },
  { timestamps: true }
);

// import { DataTypes } from 'sequelize';
// import sequelize from '../db/postgresConnection.js';

// const User = sequelize.define('User', {
//   id: {
//     type: DataTypes.INTEGER,
//     primaryKey: true,
//     autoIncrement: true
//   },
//   username: {
//     type: DataTypes.STRING,
//     unique: true
//   },
//   email: {
//     type: DataTypes.STRING,
//     unique: true
//   },
//   hashed_password: DataTypes.STRING,
//   role: DataTypes.STRING
// });
const User = mongoose.model("User", userSchema);

export default User;
