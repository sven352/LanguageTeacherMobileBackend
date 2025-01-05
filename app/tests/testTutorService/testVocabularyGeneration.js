import vocabularyGeneration from "../../services/tutor/nodes/vocabularyGeneration.js";

const testDB = async () => {
  try {
    const result = await vocabularyGeneration({newTopic: {topic_type: "vocabulary", subtopic_id: 8}}, {configurable: {uiLanguage: "de", studyLanguage: "fr", userId: 1}});
    console.log("completed")
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();