import dbService from "../../services/dbService.js";

const testDB = async () => {
  const service = new dbService();
  try {
    const rows = await service.joinUserCorpusWithCorpus(1, "fr", "en");
    console.log("Test DB Result:", rows);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();