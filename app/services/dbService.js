//-----------------------------------
// vocabularyService.js
import pool from "../db/postgresConnection.js";

class dbService {
  // TODO: filter by user_id
  // TODO: add study_language to user_corpus table; filter by study_language

  async getCorpus(ui_language, study_language) {
    try {
      const query = 
            `SELECT 
            corpus_id,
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

  async getTopicCorpus(ui_language, study_language, grammar_topic_id, vocab_topic_id) {
    try {
      const query =
            `SELECT
            corpus_id,
            vocab_topic_id,
            grammar_topic_id,
            vocabulary_${ui_language} AS ui_vocabulary,
            vocabulary_${study_language} AS study_vocabulary,
            is_sentence
            FROM public.corpus
            WHERE grammar_topic_id = $1 OR vocab_topic_id = $2
            `;
      const { rows } = await pool.query(query, [grammar_topic_id, vocab_topic_id]);
      return rows;
    } catch (error) {
      console.error("Error fetching topic corpus:", error);
      throw error;
    }
  }

  async uploadCorpus(corpus) {
    const client = await pool.connect();
    try {
      // Start a transaction
      await client.query('BEGIN');      
      for (const entry of corpus) {
        const vocab_topic_id = entry.topic_type === "vocabulary" ? entry.topic_id : null;
        const grammar_topic_id = entry.topic_type === "grammar" ? entry.topic_id : null;

        console.log("vocabulary_de", entry.vocabulary_de);
        const query = `
            INSERT INTO public.corpus (
            vocab_topic_id, 
            grammar_topic_id, 
            vocabulary_de, 
            vocabulary_en,
             vocabulary_fr, 
             is_sentence,
             audio,
             audio_translation )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`;

        const values = [
          vocab_topic_id,
          grammar_topic_id,
          entry.vocabulary_de,
          entry.vocabulary_en,
          entry.vocabulary_fr,
          entry.is_sentence,
          null,
          null,
        ];
        await client.query(query, values);
      }
      await client.query('COMMIT');
      console.log("Corpus uploaded successfully");
    } catch (error) {
      await client.query('ROLLBACK');
      console.error("Error uploading corpus:", error);
      throw error;
    } finally {
      // Release the client back to the pool
      client.release();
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
      console.error("Error fetching grammar topics:", error);
      throw error;
    }
  }

  async getGrammarTopic(grammar_topic_id) {
    try {
        const query = `
            SELECT 
              grammar_topics.grammar_topic,
              grammar_topics.grammar_subtopic,
              grammar_topics.cefr_level,
              grammar_topics.cefr_sublevel
            FROM public.grammar_topics
            WHERE grammar_topic_id = $1`;
        const { rows } = await pool.query(query, [grammar_topic_id]);
        return rows;
    } catch (error) {
      console.error("Error fetching grammar topic:", error);
      throw error;
    }
  }


  async getUserCorpus(user_id, study_language) {
    try {
        const query = `
            SELECT * FROM public.user_corpus
            WHERE user_id = $1
            AND study_language = $2
            ORDER BY user_corpus_id ASC`;

      const { rows } = await pool.query(query, [user_id, study_language]);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      throw error;
    }
  }

  async getUserCorpusOverview(user_id, study_language) {
    try {
      const query = `
            SELECT
            vocabulary_${study_language} AS study_vocabulary,
            status
            FROM public.corpus
            LEFT JOIN public.user_corpus
            ON corpus.corpus_id = user_corpus.corpus_id
            WHERE user_id = $1
            AND study_language = $2
            ORDER BY user_corpus_id ASC`;
      const { rows } = await pool.query(query, [user_id, study_language]);
      return rows;
    } catch (error) {
      console.error("Error fetching user corpus overview:", error);
      throw error;
    }
  }

  async joinUserCorpusWithCorpus(user_id, study_language, ui_language) {
    try {
      const query = `
        SELECT uc.user_corpus_id,
               uc.user_id,
               uc.attempts_easy,
               uc.attempts_medium,
               uc.attempts_hard,
               uc.score_easy,
               uc.score_medium,
               uc.score_hard,
               uc.overall_score,
               uc.report,
               uc.status,
               uc.last_review,
               uc.study_language,
               c.corpus_id,
               c.vocab_topic_id,
               c.grammar_topic_id,
               c.vocabulary_${ui_language} AS ui_vocabulary,
               c.vocabulary_${study_language} AS study_vocabulary,
               c.audio,
               c.audio_translation,
               c.is_sentence,
               c.vocabulary_de
        FROM public.user_corpus uc
        JOIN public.corpus c
        ON uc.corpus_id = c.corpus_id
        WHERE uc.study_language = $1 AND uc.user_id = $2
        ORDER BY uc.user_corpus_id
        LIMIT 10;
      `;
  
      const { rows } = await pool.query(query, [study_language, user_id]);
      return rows;
    } catch (error) {
      console.error("Error fetching user corpus overview:", error);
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

  async getUserGrammarTopicsOverview(userId, sublevels) {
    // join grammar topics and user grammar topics
    try {
        const query = `
        SELECT 
            grammar_topics.grammar_topic_id,
            grammar_topics.cefr_level,
            grammar_topics.cefr_sublevel,
            grammar_topics.grammar_topic,
            grammar_topics.grammar_subtopic,
            user_grammar_topics.user_grammar_topic_id,
            user_grammar_topics.user_id,
            user_grammar_topics.status,
            user_grammar_topics.report
        FROM public.grammar_topics
        LEFT JOIN public.user_grammar_topics
        ON grammar_topics.grammar_topic_id = user_grammar_topics.grammar_topic_id
        AND user_grammar_topics.user_id = $1
        WHERE grammar_topics.cefr_sublevel = ANY($2)
        ORDER BY grammar_topic_id ASC
        `;

      const { rows } = await pool.query(query, [userId, sublevels]);
      return rows;
    } catch (error) {
      console.error("Error fetching UserGrammarOverview:", error);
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

  async getUserVocabularyTopicsOverview(userId, sublevels) {
    // join vocabulary topics and user vocabulary topics
    try {
        const query = `
        SELECT 
            vocab_topics.vocab_topic_id,
            vocab_topics.vocab_topic,
            vocab_topics.vocab_subtopic,
            vocab_topics.cefr_level,
            vocab_topics.cefr_sublevel,
            user_vocabulary_topics.user_vocabulary_topic_id,
            user_vocabulary_topics.user_id,
            user_vocabulary_topics.status,
            user_vocabulary_topics.report,
            user_vocabulary_topics.not_started,
            user_vocabulary_topics.in_progress,
            user_vocabulary_topics.mastered
        FROM public.vocab_topics
        LEFT JOIN public.user_vocabulary_topics
        ON vocab_topics.vocab_topic_id = user_vocabulary_topics.vocab_topic_id
        AND user_vocabulary_topics.user_id = $1
        WHERE vocab_topics.cefr_sublevel = ANY($2)
        ORDER BY vocab_topic_id ASC
        `;

      const { rows } = await pool.query(query, [userId, sublevels]);
      return rows;
    } catch (error) {
      console.error("Error fetching UserVocabularyOverview:", error);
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

  async getVocabularyTopic(vocab_topic_id) {
    try {
        const query = `
        SELECT 
          vocab_topics.vocab_topic,
          vocab_topics.vocab_subtopic,
          vocab_topics.cefr_level,
          vocab_topics.cefr_sublevel
        FROM public.vocab_topics
        WHERE vocab_topic_id = $1`;

      const { rows } = await pool.query(query, [vocab_topic_id]);
      return rows;
    } catch (error) {
      console.error("Error fetching vocabulary topic:", error);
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
