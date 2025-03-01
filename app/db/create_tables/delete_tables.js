import pool from "../postgresConnection.js";

const schema = "dev";

const deleteTables = async () => {
    // await pool.query(`
    //     CREATE TABLE IF NOT EXISTS dev.dummytable (
    //         dummy_id SERIAL PRIMARY KEY
    //     );
    // `);

    // await pool.query(`DROP TABLE IF EXISTS dev.dummytable;`);

    await pool.query(`
        DROP TABLE IF EXISTS dev.user_corpus;
        DROP TABLE IF EXISTS dev.user_grammar_topics;
        DROP TABLE IF EXISTS dev.user_vocabulary_topics;
        DROP TABLE IF EXISTS dev.translations;
        DROP TABLE IF EXISTS dev.corpus;
        DROP TABLE IF EXISTS dev.contents;
        DROP TABLE IF EXISTS dev.contexts;
        DROP TABLE IF EXISTS dev.vocabulary_topics;
        DROP TABLE IF EXISTS dev.grammar_topics;
        DROP TABLE IF EXISTS dev.content_types;
        DROP TABLE IF EXISTS dev.content_pos_types;
        DROP TABLE IF EXISTS dev.content_phrase_types;
        DROP TABLE IF EXISTS dev.content_sentence_types;
        DROP TABLE IF EXISTS dev.content_tenses;
        DROP TABLE IF EXISTS dev.language_codes;
    `);
}

await deleteTables(schema);


