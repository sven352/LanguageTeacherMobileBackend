import dbService from "../../services/dbService.js";

const testDB = async () => {
  const service = new dbService();
  try {
    const grammer = await service.getGrammerTopics();
    console.log("Test DB Result:", grammer);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();
