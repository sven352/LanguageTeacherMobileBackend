import VocabularyServiceDB from "../services/vocabularyServiceDB.js";

const testDB = async () => {
  const service = new VocabularyServiceDB();
  try {
    const vocabulary = await service.readVocabularyFromDB("german", "french");
    console.log("Test DB Result:", vocabulary);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();
