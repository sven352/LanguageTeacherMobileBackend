// Import required libraries
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectMongoDB from '../../db/mongodbConnection.js';


// Load environment variables from .env file
dotenv.config();



// Function to fetch all user messages
const getExercisesBySessionId = async () => {
    try {
        // Connect to MongoDB
        const conn = await connectMongoDB();
        // Access the collection
        //const userMessages = conn.connection.db.collection('user_messages');
        const session_exercises = mongoose.connection.db.collection('exercises');
        // Fetch all documents
        const exercises = await session_exercises.find({}).toArray();
        // Log the results
        console.log('All user messages:', exercises);
    // Log the results in a pretty JSON format
    console.log('All user messages:', JSON.stringify(exercises, null, 2));
    } catch (error) {
        console.error('Error fetching user messages:', error);
    } finally {
        // Close the connection
        mongoose.connection.close();
    }
};

// Execute the function
getExercisesBySessionId();
