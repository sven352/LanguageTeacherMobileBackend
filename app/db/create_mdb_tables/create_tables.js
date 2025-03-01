import mongoose from "mongoose";

import path from "path";
import readXlsxFile from "read-excel-file/node";
import { fileURLToPath } from "url";
import GrammarTopic from "../../models/GrammarTopic.js";
import VocabularyTopic from "../../models/VocabularyTopic.js";
import connectMongoDB from "../mongodbConnection.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const grammar_topic_xlsx = "Postgres_Grammar_Topics_2025_01_03.xlsx";
const vocabulary_topic_xlsx = "Postgres_Vocab_Topics_2025_01_03.xlsx";

const grammarFilePath = path.join(__dirname, grammar_topic_xlsx);
const vocabularyFilePath = path.join(__dirname, vocabulary_topic_xlsx);

const fillGrammarTopics = async () => {
    await connectMongoDB();

    let rows = await readXlsxFile(grammarFilePath);

    // rows[0] will likely be the header row, so we skip it with slice(1)
    const grammarTopicsData = rows.slice(1).map((row) => {
        return {
          // This depends on your Excel columns layout (indexes may differ)
          // row[0] -> cefr_level, row[1] -> cefr_sublevel, row[2] -> grammar_topic, row[3] -> grammar_subtopic
          study_language: "fr",      // or whichever language code you want
          cefr_level: row[0],
          cefr_sublevel: row[1],
          grammar_category: "Grammar", // or row[2] if your CSV has a column for it
          grammar_topic: row[2],
          grammar_subtopic: row[3],
        };
      });
  
       for (const topic of grammarTopicsData) {
         await GrammarTopic.updateOne(
           {
             // your unique criteria
             study_language: topic.study_language,
             cefr_level: topic.cefr_level,
             cefr_sublevel: topic.cefr_sublevel,
             grammar_category: topic.grammar_category,
             grammar_topic: topic.grammar_topic,
             grammar_subtopic: topic.grammar_subtopic,
           },
           { $setOnInsert: topic },
           { upsert: true } // If not found, insert. If found, do nothing
         );
       }
       console.log("Data upserted successfully!");

       rows = await readXlsxFile(vocabularyFilePath);

        const vocabularyTopicsData = rows.slice(1).map((row) => {
            return {
                // This depends on your Excel columns layout (indexes may differ)
                // row[0] -> cefr_level, row[1] -> cefr_sublevel, row[2] -> vocabulary_topic, row[3] -> vocabulary_subtopic
                study_language: "fr",      // or whichever language code you want
                cefr_level: row[0],
                cefr_sublevel: row[1],
                vocabulary_topic: row[2],
                vocabulary_subtopic: row[4],
            };
        }
        );
        for (const topic of vocabularyTopicsData) {
            await VocabularyTopic.updateOne(
            {
                // your unique criteria
                study_language: topic.study_language,
                cefr_level: topic.cefr_level,
                cefr_sublevel: topic.cefr_sublevel,
                vocabulary_topic: topic.vocabulary_topic,
                vocabulary_subtopic: topic.vocabulary_subtopic,
            },
            { $setOnInsert: topic },
            { upsert: true } // If not found, insert. If found, do nothing
            );
        }

    console.log("Data upserted successfully!");

    mongoose.connection.close();
}







await fillGrammarTopics();