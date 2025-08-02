// mongodb connection
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();
// console.log('MONGODB_URI:', process.env.MONGODB_URI);
// console.log('MONGODB_NAME:', process.env.MONGODB_NAME);

const connectMongoDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI, {
            dbName: process.env.MONGODB_NAME, // name of the database: e.g. 'dev'
        });
        console.log('MongoDB connected');
    } catch (error) {
        console.log('MongoDB connection failed')
        console.log(error);
    }
}

export const disconnectMongoDB = async () => {
    try {
        await mongoose.connection.close();
        console.log('MongoDB disconnected');
    } catch (error) {
        console.log('MongoDB disconnection failed');
        console.log(error);
    }
}

export default connectMongoDB