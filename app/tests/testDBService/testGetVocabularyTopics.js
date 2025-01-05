import vocabularyTopicService from "../services/vocabularyTopicService.js";

const testDB = async () => {
  const service = new vocabularyTopicService();
  try {
    const vocabulary = await service.getVocabularyTopics("german", "french");
    console.log("Test DB Result:", vocabulary);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();
