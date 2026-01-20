// Test script for vocabulary deduplication
import vocabularySourceService from "../app/services/vocabularySourceService.js";
import connectMongoDB from "../app/db/mongodbConnection.js";

async function testVocabularyDeduplication() {
    try {
        // Connect to database
        await connectMongoDB();
        console.log("Connected to database");

        // Test vocabulary items with duplicates
        const testVocabulary = [
            {
                studyLanguageText: "Hello",
                translationLanguageText: "Hola",
                studyLanguage: "en",
                translationLanguage: "es",
                audioFileName: null,
                audioUrl: null
            },
            {
                studyLanguageText: "Hello",
                translationLanguageText: "Hola",
                studyLanguage: "en",
                translationLanguage: "es",
                audioFileName: null,
                audioUrl: null
            },
            {
                studyLanguageText: "Goodbye",
                translationLanguageText: "Adiós",
                studyLanguage: "en",
                translationLanguage: "es",
                audioFileName: null,
                audioUrl: null
            }
        ];

        console.log("Processing vocabulary items...");
        const processedIds = await vocabularySourceService.processVocabularyItems(testVocabulary);
        
        console.log(`Processed ${testVocabulary.length} vocabulary items into ${processedIds.length} unique entries`);
        console.log("Vocabulary Source IDs:", processedIds);

        // Retrieve the vocabulary items
        const retrievedVocab = await vocabularySourceService.getVocabularyByIds(processedIds);
        console.log("Retrieved vocabulary:", retrievedVocab.map(v => ({
            id: v._id,
            studyText: v.studyLanguageText,
            translationText: v.translationLanguageText,
            usageCount: v.usageCount
        })));

        console.log("Test completed successfully!");
        process.exit(0);
    } catch (error) {
        console.error("Test failed:", error);
        process.exit(1);
    }
}

testVocabulary();