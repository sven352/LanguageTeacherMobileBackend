import dbService from "../../services/dbService.js";

const testDB = async () => {
  const service = new dbService();
  try {
    const rows = await service.getUserVocabularyTopicsOverview(1);
    console.log("Test DB Result:", rows);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();