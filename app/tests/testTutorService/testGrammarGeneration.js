import grammarGeneration  from "../../services/tutor/nodes/grammarGeneration.js";
const testDB = async () => {
  try {
    const result = await grammarGeneration({newTopic: {topic_type: "vocabulary", subtopic_id: 3}}, {configurable: {uiLanguage: "de", studyLanguage: "fr", userId: 1}});
    console.log("completed")
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();