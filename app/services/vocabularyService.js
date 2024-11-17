import pool from "../db/postgresConnection.js";

class VocabularyService {
  async readVocabularyFromDB(ui_language, study_language) {
    try {
      const query = `
        SELECT 
          lecture, 
          topic, 
          vocabulary_${ui_language} AS ui_vocabulary,
          vocabulary_${study_language} AS study_vocabulary,
          audio_${ui_language} AS ui_audio,
          audio_${study_language} AS study_audio
        FROM vocabulary
        WHERE word = true;`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }
}

export default VocabularyService;
