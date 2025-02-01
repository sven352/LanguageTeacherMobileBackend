import getVocabularyTopics from "../../services/dbService.js";

const testDB = async () => {
  const service = new getVocabularyTopics();
  try {
    const vocabulary = await service.getVocabularyTopics("german", "french");
    console.log("Test DB Result:", vocabulary);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();
