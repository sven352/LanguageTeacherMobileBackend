import { io } from "socket.io-client";
import axios from "axios";

// Backend API URI
const API_URI = "http://localhost:8000";

// User credentials
const testCredentials = {
  username: "Sven",
  password: "123456",
};

// Function to fetch a valid token
async function getAuthToken() {
  try {
    console.log("Fetching token...");
    const response = await axios.post(`${API_URI}/login`, testCredentials, {
      timeout: 1000, // Timeout in milliseconds
    });
    console.log("Login response:", response.data);
    return response.data.token; // Extract and return the token
  } catch (error) {
    console.error(
      "Error fetching token:",
      error.response?.data || error.message
    );
    process.exit(1); // Exit if token fetch fails
  }
}

// Main function to initialize the socket
async function main() {
  const token = await getAuthToken(); // Get a valid token
  console.log("Fetched token:", token);

  const uiLanguage = "en";
  const studyLanguage = "fr";

  // Initialize the socket with authentication data
  const socket = io("http://localhost:8000", {
    auth: {
      token, // Use the fetched token
      uiLanguage, // Mock UI language
      studyLanguage, // Mock study language
    },
  });

  // Set up socket event listeners
  socket.on("connect", () => {
    console.log("Connected to server with token:", token);

    // Request vocabulary from the backend
    console.log("Emitting requestVocabularyDB event");
    socket.emit("requestExercises");
  });

  // Listen for the exercises response
  socket.on("exercises", (data) => {
    console.log("Received exercises:", JSON.stringify(data, null, 2));
  });

  // Listen for unauthorized event (if authentication fails)
  socket.on("unauthorized", () => {
    console.error("Unauthorized access: Authentication failed.");
  });

  // Listen for errors emitted from the server
  socket.on("error", (err) => {
    console.error("Socket error:", err.message || err);
  });

  // Handle disconnection
  socket.on("disconnect", () => {
    console.log("Disconnected from server");
  });
}

// Run the main function
main();
