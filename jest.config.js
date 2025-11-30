export default {
  testEnvironment: 'node', // Set the test environment to Node.js
  testMatch: ["**/tests/**/*.test.js", "**/__tests__/**/*.test.js"], // Match test files
  testPathIgnorePatterns: ["/node_modules/"],
  transform: {}, // Disable transformation for ES modules
};

