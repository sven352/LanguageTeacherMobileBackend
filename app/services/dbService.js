//-----------------------------------
// vocabularyService.js
import pool from "../db/postgresConnection.js";

class dbService {

  async getCorpus(ui_language, study_language) {
    try {
      const query = 
            `SELECT 
            vocab_topic_id,
            grammar_topic_id,
            vocabulary_${ui_language} AS ui_vocabulary,
            vocabulary_${study_language} AS study_vocabulary,
            is_sentence
            FROM public.corpus
           `;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching corpus:", error);
      throw error;
    }
  }

  async getGrammerTopics() {
    try {
        const query = `
            SELECT * FROM public.grammar_topics
            ORDER BY grammar_topic_id ASC`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }

  async getUserCorpus() {
    try {
        const query = `
            SELECT * FROM public.user_corpus
            ORDER BY user_corpus_id ASC`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }

  async getUserExercises() {
    try {
        const query = `
            SELECT * FROM public.user_exercises
            ORDER BY user_exercise_id ASC `;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }


  async getUserGrammerTopics() {
    try {
        const query = `
        SELECT * FROM public.user_grammar_topics
        ORDER BY user_grammar_topic_id ASC `;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }

  async getUserGrammerTopicsInProgress() {
    try {
        const query = `
        SELECT * FROM public.user_grammar_topics
        WHERE status = 'in_progress'`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching user_grammar_topics:", error);
      throw error;
    }
  }

  async getUserVocabularyTopics() {
    try {
        const query = `
        SELECT * FROM public.user_vocabulary_topics
        ORDER BY user_vocabulary_topic_id ASC`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }


  async getUserVocabularyTopicsInProgress() {
    try {
        const query = `
        SELECT * FROM public.user_vocabulary_topics
        WHERE status = 'in_progress'`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching user_vocabulary_topics:", error);
      throw error;
    }
  }


  async getVocabularyTopics() {
    try {
        const query = `
        SELECT * FROM public.vocab_topics
        ORDER BY vocab_topic_id ASC `;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }

  
  // old function to get hardcoded vocabulary
  async readVocabularyFromDB(ui_language, study_language) {
    try {
      const query = `
        SELECT 
          lecture, 
          topic, 
          vocabulary_${ui_language} AS ui_vocabulary,
          vocabulary_${study_language} AS study_vocabulary,
          audio_${ui_language} AS ui_audio,
          audio_${study_language} AS study_audio,
          sentence AS is_sentence,
          word AS is_word
        FROM vocabulary`;

      const { rows } = await pool.query(query);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }
  
}

export default dbService;
