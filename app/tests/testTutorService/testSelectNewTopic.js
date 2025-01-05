import tutor from "../../services/tutor/tutorService.js";

const testDB = async () => {
  const service = new tutor();
  try {
    const rows = await service.selectNewTopics();
    console.log("Test DB Result:", rows);
  } catch (error) {
    console.error("Error testing DB:", error);
  }
};

testDB();