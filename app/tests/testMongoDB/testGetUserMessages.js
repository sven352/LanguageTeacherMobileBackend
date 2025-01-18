// Import required libraries
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectMongoDB from '../../db/mongodbConnection.js';


// Load environment variables from .env file
dotenv.config();



// Function to fetch all user messages
const fetchAllUserMessages = async () => {
    try {
        // Connect to MongoDB
        const conn = await connectMongoDB();
        

        // Access the collection
        //const userMessages = conn.connection.db.collection('user_messages');
        const userMessages = mongoose.connection.db.collection('user_messages');

        // Fetch all documents
        const messages = await userMessages.find({}).toArray();

        // Log the results
        console.log('All user messages:', messages);
    } catch (error) {
        console.error('Error fetching user messages:', error);
    } finally {
        // Close the connection
        mongoose.connection.close();
    }
};

// Execute the function
fetchAllUserMessages();
