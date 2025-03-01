import path from "path";
import { fileURLToPath } from 'url';
import readXlsxFile from 'read-excel-file/node';

import pool from "../postgresConnection.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const schema = "dev";

const languageEntries = [
    { code: 'de', name: 'German' },
    { code: 'fr', name: 'French' },
    { code: 'it', name: 'Italian' },
    { code: 'gb', name: 'British English' },
    { code: 'us', name: 'American English' },
    { code: 'es', name: 'Spanish' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'gr', name: 'Greek' },
    { code: 'ru', name: 'Russian' },
    { code: 'se', name: 'Swedish' },
    { code: 'no', name: 'Norwegian' },
    { code: 'cn', name: 'Chinese' },
    { code: 'jp', name: 'Japanese' },
    { code: 'kr', name: 'Korean' },
    { code: 'tr', name: 'Turkish' },
    { code: 'sa', name: 'Arabic (Saudi)' },
  ];

const contentTypes = [
    "word", 
    "phrase", 
    "sentence", 
    "idiom", 
    "conjugation"
];

const posTypes = [
    "noun",
    "verb",
    "adjective",
    "adverb",
    "pronoun",
    "article",
    "preposition",
    "conjunction",
    "interjection"
];
const phraseTypes = [
    "noun phrase",
    "verb phrase",
    "prepositional phrase",
    "adjective phrase"
];
const sentenceTypes = [
    "statement",
    "question",
    "exclamation"
];
const tenses = [
    "présent",
    "imparfait",
    "passé composé",
    "plus-que-parfait",
    "passé simple",
    "passé antérieur",
    "futur simple",
    "futur antérieur",
    "conditionnel présent",
    "conditionnel passé",
    "subjonctif présent",
    "subjonctif passé",
    "subjonctif imparfait",
    "subjonctif plus-que-parfait",
    "impératif présent",
    "impératif passé",
    "infinitif présent",
    "infinitif passé",
    "participe présent",
    "participe passé",
    "gérondif"
];

const languageCode = "fr"; // French

const vocab_topic_xlsx = "Postgres_Vocab_Topics_2025_01_03.xlsx";
const grammar_topic_xlsx = "Postgres_Grammar_Topics_2025_01_03.xlsx";


const fillLanguageCodesTable = async () => {
    for (const entry of languageEntries) {
        await pool.query(
            `INSERT INTO language_codes (language_code, language_name)
            VALUES ($1, $2)
            ON CONFLICT (language_code) DO NOTHING;`,
            [entry.code, entry.name]
        );
    }
}

const fillContentTypesTable = async () => {
    for (const type of contentTypes) {
        await pool.query(
            `INSERT INTO content_types (content_type)
            VALUES ($1)
            ON CONFLICT (content_type) DO NOTHING;`,
            [type]
        );
    }
}

const fillContentPosTypesTable = async () => {
    for (const pos of posTypes) {
        await pool.query(
            `INSERT INTO content_pos_types (content_pos_type, language_code)
            VALUES ($1, $2)
            ON CONFLICT (content_pos_type, language_code) DO NOTHING;`,
            [pos, languageCode]
        );
    }
}

const fillContentPhraseTypesTable = async () => {
    for (const phrase of phraseTypes) {
        await pool.query(
            `INSERT INTO content_phrase_types (content_phrase_type)
            VALUES ($1)
            ON CONFLICT (content_phrase_type) DO NOTHING;`,
            [phrase]
        );
    }
}

const fillContentSentenceTypesTable = async () => {
    for (const sentenceType of sentenceTypes) {
        await pool.query(
            `INSERT INTO content_sentence_types (content_sentence_type)
            VALUES ($1)
            ON CONFLICT (content_sentence_type) DO NOTHING;`,
            [sentenceType]
        );
    }
}

const fillContentTensesTable = async () => {
    for (const tense of tenses) {
        await pool.query(
            `INSERT INTO content_tenses (content_tense, language_code)
            VALUES ($1, $2)
            ON CONFLICT (content_tense, language_code) DO NOTHING;`,
            [tense, languageCode]
        );
    }
}

const fillGrammarTopicsTable = async () => {
    const filePath = path.join(__dirname, grammar_topic_xlsx);
    console.log("Reading XLSX file from:", filePath);
  
    const rows = await readXlsxFile(filePath);

    const grammarTopics = rows.slice(1).map((row) => ({
    cefr_level: row[0], // Adjust indexes as needed
    cefr_sublevel: row[1],
    grammar_category: "grammar", // This is a placeholder value
    grammar_topic: row[2],
    grammar_subtopic: row[3],
    }));
  
    // Now iterate over each row (each row becomes an object)
    // Ensure that your Excel columns match the keys in your INSERT statement.
    for (const topic of grammarTopics) {
      // For example, if your columns in Excel are: 
      // "cefr_level", "cefr_sublevel", "grammar_topic", "grammar_subtopic"
      await pool.query(
        `INSERT INTO grammar_topics (cefr_level, cefr_sublevel, grammar_category, grammar_topic, grammar_subtopic, language_code)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (cefr_level, cefr_sublevel, grammar_category, grammar_topic, grammar_subtopic, language_code) DO NOTHING;`,
        [
          topic.cefr_level,
          topic.cefr_sublevel,
          topic.grammar_category,
          topic.grammar_topic,
          topic.grammar_subtopic,
          languageCode,
        ]
      );
    }
  };

const fillVocabularyTopicsTable = async () => {
    // xlsx with columns: cefr_level, cefr_sublevel, vocabulary_topic, vocabulary_subtopic
    const filePath = path.join(__dirname, vocab_topic_xlsx);
    console.log("Reading XLSX file from:", filePath);

    const rows = await readXlsxFile(filePath);

    const vocabularyTopics = rows.slice(1).map((row) => ({
        cefr_level: row[0], // Adjust indexes as needed
        cefr_sublevel: row[1],
        vocabulary_topic: row[2],
        vocabulary_subtopic: row[4], // row 3 is number_of_words which is not needed
    }));


    // Now iterate over each row (each row becomes an object)
    // Ensure that your Excel columns match the keys in your INSERT statement.

    for (const topic of vocabularyTopics) {
        // For example, if your columns in Excel are: 
        // "cefr_level", "cefr_sublevel", "vocabulary_topic", "vocabulary_subtopic"
        await pool.query(
            `INSERT INTO vocabulary_topics (cefr_level, cefr_sublevel, vocabulary_topic, vocabulary_subtopic, language_code)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (cefr_level, cefr_sublevel, vocabulary_topic, vocabulary_subtopic, language_code) DO NOTHING;`,
            [
                topic.cefr_level,
                topic.cefr_sublevel,
                topic.vocabulary_topic,
                topic.vocabulary_subtopic,
                languageCode,
            ]
        );
    }
}




const fillPostgresTables = async (schema) => {
    await pool.query(`SET search_path TO ${schema};`);

    await fillLanguageCodesTable();
    await fillContentTypesTable();
    await fillContentPosTypesTable();
    await fillContentPhraseTypesTable();
    await fillContentSentenceTypesTable();
    await fillContentTensesTable();
    await fillGrammarTopicsTable();
    await fillVocabularyTopicsTable();
}

await fillPostgresTables(schema);