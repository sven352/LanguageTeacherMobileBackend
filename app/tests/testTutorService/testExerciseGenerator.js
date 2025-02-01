//----------------------------------------------------------
// testExerciseSocket.js
//----------------------------------------------------------
import exerciseSessionGenerator from '../../services/tutor/nodes/exerciseGenerator.js';
import dbService from "../../services/dbService.js";

// Test function
async function runTest() {
  try {
    const user_id = 1;
    const studyLanguage = "fr";
    const uiLanguage = "de";

    // Create a mock db service
    const dbServiceInstance = new dbService();

    console.log("Fetching user vocabulary and performance data...");
    const userVocabAndPerformanceData = await dbServiceInstance.joinUserCorpusWithCorpus(
      user_id,
      studyLanguage,
      uiLanguage
    );

    // filter for vocab_topic_id = 2

    const testData = userVocabAndPerformanceData.filter((item) => item.vocab_topic_id === 2);

    console.log("*********************************************");
    console.log("testData", testData);
    console.log("*********************************************");

    console.log("Generating configured vocabulary list...");
    const configuredVocabList = await exerciseSessionGenerator(testData, {configurable: {uiLanguage: "de", studyLanguage: "fr", userId: 1}});

    console.log("Test Result: Configured Vocabulary List");
    console.log(JSON.stringify(configuredVocabList, null, 2));
  } catch (error) {
    console.error("Error during test execution:", error);
  }
}

// Execute the test
runTest();
//----------------------------------------------------------
