// Import required libraries
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectMongoDB from '../../db/mongodbConnection.js';

// Load environment variables from .env file
dotenv.config();

// Function to fetch user messages from a specific date
const fetchUserMessagesByDate = async (date) => {
    try {
        // Connect to MongoDB
        await connectMongoDB();

        // Access the collection
        const userMessages = mongoose.connection.db.collection('user_messages');

        // Define the start and end of the date range
        const startDate = new Date(date); // Start of the day
        const endDate = new Date(date);
        endDate.setUTCHours(23, 59, 59, 999); // End of the day

        // Fetch documents within the date range
        const messages = await userMessages
            .find({
                timestamp: {
                    $gte: startDate,
                    $lte: endDate,
                },
            })
            .toArray();

        // Log the results
        console.log(`User messages from ${date}:`, messages);
    } catch (error) {
        console.error('Error fetching user messages:', error);
    } finally {
        // Close the connection
        mongoose.connection.close();
    }
};

// Execute the function with the specific date
fetchUserMessagesByDate('2025-01-10');
