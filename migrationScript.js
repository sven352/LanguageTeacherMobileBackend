import connectMongoDB, { disconnectMongoDB } from "../app/db/mongodbConnection.js";
import { List } from "../app/models/lists/index.js";
import { Book } from "../app/models/books/index.js";

/**
 * Migration script to convert existing vocabularyBook lists to the new Books collection
 * This script will:
 * 1. Find all lists with listType: 'vocabularyBook'
 * 2. Create a new Book entry for each vocabularyBook
 * 3. Add the list as a subtopic within a default topic
 * 4. Remove the listType field from all lists
 */

async function migrateVocabularyBooksToBooks() {
    console.log("Starting migration of vocabulary books...");

    try {
        // Connect to MongoDB
        await connectMongoDB();

        // Find all lists with listType: 'vocabularyBook'
        const vocabularyBookLists = await List.find({ listType: 'vocabularyBook' });
        console.log(`Found ${vocabularyBookLists.length} vocabulary book lists to migrate`);

        let migratedCount = 0;

        for (const list of vocabularyBookLists) {
            try {
                console.log(`Migrating vocabulary book: ${list.title} (ID: ${list._id})`);

                // Create a new Book for this vocabulary book
                const newBook = new Book({
                    title: list.title,
                    description: list.description || `Migrated from vocabulary book: ${list.title}`,
                    studyLanguage: list.studyLanguage,
                    knownLanguage: list.knownLanguage,
                    ownerId: list.ownerId,
                    status: list.status,
                    lastPracticedAt: list.lastPracticedAt,
                    totalPracticeSessions: list.totalPracticeSessions,
                    completionPercentage: list.completionPercentage,
                    topics: [{
                        topicTitle: "Main Content",
                        description: "Content migrated from vocabulary book",
                        subtopics: [{
                            subtopicTitle: list.title,
                            listId: list._id,
                            order: 0
                        }],
                        order: 0
                    }],
                    totalLists: 1,
                    totalVocabulary: list.vocabulary ? list.vocabulary.length : 0
                });

                await newBook.save();
                console.log(`✓ Created new book: ${newBook.title} (ID: ${newBook._id})`);
                
                migratedCount++;
            } catch (error) {
                console.error(`✗ Error migrating vocabulary book ${list.title}:`, error.message);
            }
        }

        // Remove listType field from all lists in the collection
        console.log("Removing listType field from all lists...");
        const updateResult = await List.updateMany(
            {},
            { $unset: { listType: "" } }
        );
        console.log(`✓ Removed listType field from ${updateResult.modifiedCount} lists`);

        console.log(`Migration completed successfully!`);
        console.log(`- Migrated ${migratedCount} vocabulary books to Books collection`);
        console.log(`- Removed listType field from ${updateResult.modifiedCount} lists`);

    } catch (error) {
        console.error("Migration failed:", error);
        process.exit(1);
    } finally {
        await disconnectMongoDB();
    }
}

async function rollbackMigration() {
    console.log("Starting rollback of migration...");
    
    try {
        await connectMongoDB();
        
        // Find all books
        const books = await Book.find({});
        console.log(`Found ${books.length} books to rollback`);
        
        let rolledBackCount = 0;
        
        for (const book of books) {
            try {
                // Find lists referenced by this book
                const listIds = [];
                book.topics.forEach(topic => {
                    topic.subtopics.forEach(subtopic => {
                        listIds.push(subtopic.listId);
                    });
                });
                
                // Add listType back to the lists
                if (listIds.length > 0) {
                    await List.updateMany(
                        { _id: { $in: listIds } },
                        { $set: { listType: 'vocabularyBook' } }
                    );
                }
                
                console.log(`✓ Restored listType for ${listIds.length} lists from book: ${book.title}`);
                rolledBackCount++;
                
            } catch (error) {
                console.error(`✗ Error rolling back book ${book.title}:`, error.message);
            }
        }
        
        // Delete all books
        const deleteResult = await Book.deleteMany({});
        console.log(`✓ Deleted ${deleteResult.deletedCount} books from Books collection`);
        
        // Restore listType field to remaining lists with default value
        const restoreResult = await List.updateMany(
            { listType: { $exists: false } },
            { $set: { listType: 'lesson' } }
        );
        console.log(`✓ Restored listType field to ${restoreResult.modifiedCount} lists`);
        
        console.log(`Rollback completed successfully!`);
        
    } catch (error) {
        console.error("Rollback failed:", error);
        process.exit(1);
    } finally {
        await disconnectMongoDB();
    }
}

// Check command line arguments
const command = process.argv[2];

if (command === 'migrate') {
    migrateVocabularyBooksToBooks();
} else if (command === 'rollback') {
    rollbackMigration();
} else {
    console.log("Usage:");
    console.log("  node migrationScript.js migrate   - Convert vocabularyBook lists to Books collection");
    console.log("  node migrationScript.js rollback  - Rollback the migration");
    process.exit(1);
}