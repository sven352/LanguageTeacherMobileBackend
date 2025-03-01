import pool from "../postgresConnection.js";


const createLanguageCodesTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS language_codes (
            language_code varchar(5) PRIMARY KEY,
            language_name TEXT NOT NULL,
            UNIQUE (language_code)
        );
    `);
}

const createContentTypesTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS content_types (
            content_type_id SERIAL PRIMARY KEY,
            content_type VARCHAR(50) NOT NULL,
            UNIQUE (content_type)
        );
    `);
}

const createContentPosTypesTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS content_pos_types (
        content_pos_type_id SERIAL PRIMARY KEY,    
        content_pos_type VARCHAR(50) NOT NULL,
        language_code varchar(5) NOT NULL,
        FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
        UNIQUE (content_pos_type, language_code)
        );
    `);
}

const createContentPhraseTypesTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS content_phrase_types (
        content_phrase_type_id SERIAL PRIMARY KEY,
        content_phrase_type VARCHAR(50) NOT NULL,
        UNIQUE (content_phrase_type)
    );
    `);
}

const createContentSentenceTypesTable = async () => {   
    await pool.query(`
        CREATE TABLE IF NOT EXISTS content_sentence_types (
        content_sentence_type_id SERIAL PRIMARY KEY,
        content_sentence_type VARCHAR(50) NOT NULL,
        UNIQUE (content_sentence_type)
    );
    `);
}

const createContentTensesTable = async () => {

    await pool.query(`
        CREATE TABLE IF NOT EXISTS content_tenses (
        content_tense_id SERIAL PRIMARY KEY,
        content_tense VARCHAR(50) NOT NULL,
        language_code varchar(5) NOT NULL,
        FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
        UNIQUE (content_tense, language_code)
    );
    `);
}

const createGrammarTopicsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS grammar_topics (
            grammar_topic_id SERIAL PRIMARY KEY,
            cefr_level VARCHAR(10) NOT NULL,
            cefr_sublevel VARCHAR(10) NOT NULL,
            grammar_category VARCHAR(50) NOT NULL,
            grammar_topic VARCHAR(150) NOT NULL,
            grammar_subtopic VARCHAR(250) NOT NULL,
            language_code varchar(5) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (cefr_level, cefr_sublevel, grammar_category, grammar_topic, grammar_subtopic, language_code),
            CHECK (cefr_level IN ('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
            CHECK (cefr_sublevel IN ('A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2', 'C2.1', 'C2.2')),
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code)
        );
    `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "grammar_topics");
}

const createVocabularyTopicsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS vocabulary_topics (
            vocabulary_topic_id SERIAL PRIMARY KEY,
            cefr_level VARCHAR(10) NOT NULL,
            cefr_sublevel VARCHAR(10) NOT NULL,
            vocabulary_topic VARCHAR(150) NOT NULL,
            vocabulary_subtopic VARCHAR(250) NOT NULL,
            language_code varchar(5) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,  
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (cefr_level, cefr_sublevel, vocabulary_topic, vocabulary_subtopic, language_code),
            CHECK (cefr_level IN ('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
            CHECK (cefr_sublevel IN ('A0', 'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1.1', 'C1.2', 'C2.1', 'C2.2')),
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code)
        );
    `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "vocabulary_topics");


}

const createContextsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS contexts (
            context_id SERIAL PRIMARY KEY,
            content_type_id INTEGER NOT NULL,
            content_pos_type_id INTEGER,
            content_phrase_type_id INTEGER,
            content_sentence_type_id INTEGER,
            content_tense_id INTEGER,
            FOREIGN KEY (content_type_id) REFERENCES content_types(content_type_id),
            FOREIGN KEY (content_pos_type_id) REFERENCES content_pos_types(content_pos_type_id),
            FOREIGN KEY (content_phrase_type_id) REFERENCES content_phrase_types(content_phrase_type_id),
            FOREIGN KEY (content_sentence_type_id) REFERENCES content_sentence_types(content_sentence_type_id),
            FOREIGN KEY (content_tense_id) REFERENCES content_tenses(content_tense_id),
            UNIQUE (content_type_id, content_pos_type_id, content_phrase_type_id, content_sentence_type_id, content_tense_id)
        );
    `);

}

const createContentsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS contents (
            content_id SERIAL PRIMARY KEY,
            language_code varchar(5) NOT NULL,
            text TEXT NOT NULL,
            audio_url VARCHAR(2048),
            image_url VARCHAR(2048),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            UNIQUE (language_code, text)
        );
    `);
    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "contents"); 
}

const createCorpusTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS corpus (
            corpus_id SERIAL PRIMARY KEY,
            grammar_topic_id INTEGER,
            vocabulary_topic_id INTEGER,
            language_code varchar(5) NOT NULL,
            context_id INTEGER NOT NULL,
            content_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (grammar_topic_id) REFERENCES grammar_topics(grammar_topic_id),
            FOREIGN KEY (vocabulary_topic_id) REFERENCES vocabulary_topics(vocabulary_topic_id),
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            FOREIGN KEY (context_id) REFERENCES contexts(context_id),
            FOREIGN KEY (content_id) REFERENCES contents(content_id),
            UNIQUE (grammar_topic_id, vocabulary_topic_id, language_code, context_id, content_id)
        );
        `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "corpus");
}

const createTranslationsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS translations (
            translation_id SERIAL PRIMARY KEY,
            language_code varchar(5) NOT NULL,
            content_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            FOREIGN KEY (content_id) REFERENCES contents(content_id),
            UNIQUE (language_code, content_id)
        );
    `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "translations");
}
        
const createUserVocabularyTopicsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS user_vocabulary_topics (
            user_vocabulary_topic_id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            vocabulary_topic_id INTEGER NOT NULL,
            language_code varchar(5) NOT NULL,
            num_not_started INTEGER,
            num_in_progress INTEGER,
            num_completed INTEGER,
            report TEXT,
            status VARCHAR(50),
            last_reviewed TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (vocabulary_topic_id) REFERENCES vocabulary_topics(vocabulary_topic_id),
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            UNIQUE (user_id, vocabulary_topic_id, language_code)
        );
        `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "user_vocabulary_topics");
}

const createUserGrammarTopicsTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS user_grammar_topics (
            user_grammar_topic_id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            grammar_topic_id INTEGER NOT NULL,
            language_code varchar(5) NOT NULL,
            attempts_easy INTEGER,
            attempts_medium INTEGER,
            attempts_hard INTEGER,
            report TEXT,
            status VARCHAR(50),
            last_reviewed TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (grammar_topic_id) REFERENCES grammar_topics(grammar_topic_id),
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            UNIQUE (user_id, grammar_topic_id, language_code)
        );
        `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "user_grammar_topics");
}


const createUserCorpusTable = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS user_corpus (
            user_corpus_id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            language_code varchar(5) NOT NULL,
            corpus_id INTEGER NOT NULL,
            attempts_easy INTEGER,
            attempts_medium INTEGER,
            attempts_hard INTEGER,
            score_easy INTEGER,
            score_medium INTEGER,
            score_hard INTEGER,
            overall_score INTEGER,
            report TEXT,
            status VARCHAR(50),
            last_reviewed TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (language_code) REFERENCES language_codes(language_code),
            FOREIGN KEY (corpus_id) REFERENCES corpus(corpus_id),
            UNIQUE (user_id, corpus_id, language_code)
        );
        `);

    // Create a trigger for automatic updated_at updates
    await addUpdatedAtTrigger(pool, "user_corpus");
}


const createTriggerUpdatedAt = async (pool,) => {
    await pool.query(`
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
          NEW.updated_at = CURRENT_TIMESTAMP;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
      `);
}

const addUpdatedAtTrigger = async (pool, table) => {
    await pool.query(`DROP TRIGGER IF EXISTS set_updated_at ON ${table};`);
    await pool.query(`
        CREATE TRIGGER set_updated_at
        BEFORE UPDATE ON ${table}
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
      `);
}


const createSchema = async (schema) => {
    await pool.query(`
        CREATE SCHEMA IF NOT EXISTS ${schema};
    `);
}

const createPostgresTables = async (schema) => {
    // create schema if not exists
    await createSchema(schema);
    // set search path to schema
    await pool.query(`SET search_path TO ${schema};`);
    // create the trigger function
    await createTriggerUpdatedAt(pool);
    // create the tables
    await createLanguageCodesTable();
    await createContentTypesTable();
    await createContentPosTypesTable();
    await createContentPhraseTypesTable();
    await createContentSentenceTypesTable();
    await createContentTensesTable();
    await createGrammarTopicsTable();
    await createVocabularyTopicsTable();
    await createContextsTable();
    await createContentsTable();
    await createCorpusTable();
    await createTranslationsTable();
    await createUserVocabularyTopicsTable();
    await createUserGrammarTopicsTable();
    await createUserCorpusTable();
}

const schema = "dev";
await createPostgresTables(schema);
    