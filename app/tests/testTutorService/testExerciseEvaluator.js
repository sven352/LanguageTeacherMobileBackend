// ---------------- testExercisesSessionEvaluator.js ----------------
import dotenv from "dotenv";

import exercisesSessionEvaluator from "../../services/tutor/nodes/exerciesSessionEvaluator.js";

// Load environment variables
dotenv.config();

/**
 * A mock function to simulate agent state and configuration.
 * Modify this to provide realistic session IDs and configuration options.
 */
const mockState = {
  sessionId: "session-1736872588101", // Replace with a valid session ID in your database
};

const mockConfig = {
  configurable: {
    sessionId: "session-1736872588101", // Same as above
    // Add other config variables as needed
  },
};

/**
 * Main test runner for the exercisesSessionEvaluator.
 */
(async function testExercisesSessionEvaluator() {
  try {
    console.log("Starting Exercise Session Evaluator Test...");

    // Invoke the evaluator
    const evaluationResult = await exercisesSessionEvaluator(mockState, mockConfig);

    // Output the result
    // console.log("\n--- Evaluation Result ---");
    // console.log(JSON.stringify(evaluationResult, null, 2));

    // Add additional assertions or checks if needed
  } catch (error) {
    console.error("Error during test:", error);
  } finally {
    console.log("Test completed.");
  }
})();
