import topicSelection from "../../services/tutor/nodes/topicSelection.js"

const testDB = async () => {
  try {
    const result = await topicSelection({"state": {}}, {"configurable": {}});
    console.log("Test DB Result:", result);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();