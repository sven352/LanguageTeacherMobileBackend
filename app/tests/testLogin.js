// Import required modules
import axios from "axios";

// Backend API URI
const API_URI = "http://localhost:8000"; // Replace with your backend API URL

// Test credentials
const testCredentials = {
  username: "Sven", // Replace with actual test username
  password: "123456", // Replace with actual test password
};

// Function to test login
async function testLogin() {
  try {
    console.log("Attempting to log in with test credentials...");

    // Make POST request to login endpoint
    const response = await axios.post(`${API_URI}/login`, testCredentials);

    // Check response
    console.log("Login successful!");
    console.log("Response data:", response.data);

    // Extract and log the token
    const token = response.data.token;
    console.log("Extracted token:", token);
  } catch (error) {
    // Log error details
    console.error("Login failed:");
    if (error.response) {
      console.error("Status:", error.response.status);
      console.error("Data:", error.response.data);
    } else {
      console.error("Error message:", error.message);
    }
  }
}

// Run the test
testLogin();
