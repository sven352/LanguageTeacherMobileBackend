import dbService from "../../services/dbService.js";

const testDB = async () => {
  const service = new dbService();
  try {
    const vocabulary = await service.readVocabularyFromDB("de", "fr");
    console.log("Test DB Result:", vocabulary);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();
