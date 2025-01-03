import pool from "../db/postgresConnection.js"; // Adjust the path to your script

const testConnection = async () => {
  try {
    console.log("Testing database connection...");
    const client = await pool.connect(); // Attempt to connect to the database
    console.log("Database connection successful!");

    // Run a simple query to test
    const res = await client.query("SELECT NOW();");
    console.log("Current time from database:", res.rows[0].now);

    client.release(); // Release the client back to the pool
  } catch (error) {
    console.error("Error testing database connection:", error);
  } finally {
    await pool.end(); // Close the pool
  }
};

testConnection();
