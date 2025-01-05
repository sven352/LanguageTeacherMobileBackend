


import dbService from "../../services/dbService.js";

const testDB = async () => {
  const service = new dbService();
  try {
    const rows = await service.getUserGrammerTopics();
    console.log("Test DB Result:", rows);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();