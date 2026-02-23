import { LIST_EVENTS } from "../events/listEvents.js";
import databaseService from "../../services/databaseService.js";
import lessonBuilder from "../../services/lessonBuilder.js";
import vocabularyTransformer from "../../utils/vocabularyTransformer.js";
import UserListProgress from "../../models/lists/UserListProgress.js";
import { getVocabularyItemStats } from "../../utils/assignmentStats.js";
import { getVocabularyItemsWithStats } from "../../utils/assignmentStats.js";
import { preGenerateListReadingExercise } from "../../utils/readingExercisePreGeneration.js";



const handleLoadListOfLists = (socket, io) => async (data) => {
    try {
        const { appMode, studyLanguage } = data;
        const userId = socket.decoded._id;
        console.log("loadListsList: userId:", userId, "appMode:", appMode, "studyLanguage:", studyLanguage);

        // Only allow users to load lists
        if (appMode !== 'user') {
            socket.emit(LIST_EVENTS.LOAD_LIST_OF_LISTS_ERROR, { message: "Lists are only available in user mode" });
            return;
        }

        const lists = await databaseService.loadListOfLists(userId, studyLanguage);

        // Load progress for each list and include vocabulary with stats for accurate progress circles
        const listsWithStats = await Promise.all(
            lists.map(async (list) => {
                const progress = await UserListProgress.findOne({
                    userId,
                    listId: list._id
                });

                // Add stats to vocabulary items (vocabulary is already transformed by database service)
                const vocabularyWithStats = list.vocabulary.map((vocabItem) => {
                    const vocabProgress = progress
                        ? progress.vocabularyProgress.find(vp => vp.vocabularyItemId.toString() === vocabItem._id.toString())
                        : null;

                    return {
                        ...vocabItem,
                        stats: vocabProgress ? getVocabularyItemStats(vocabProgress) : null
                    };
                });

                const stats = progress ? {
                    totalItems: progress.overallProgress.totalItems,
                    masteredItems: progress.overallProgress.masteredItems,
                    inProgressItems: progress.overallProgress.inProgressItems,
                    notStartedItems: progress.overallProgress.notStartedItems,
                    totalExercisesCompleted: progress.totalExercisesCompleted,
                    lastPracticeAt: progress.lastPracticeAt
                } : null;

                return {
                    ...list,
                    vocabulary: vocabularyWithStats,
                    stats
                };
            })
        );

        socket.emit(LIST_EVENTS.LIST_OF_LISTS_LOADED, { lists: listsWithStats });
    } catch (error) {
        console.error("Error loading lists:", error);
        socket.emit(LIST_EVENTS.LOAD_LIST_OF_LISTS_ERROR, { message: error.message || "Failed to load lists" });
    }
};

const handleLoadList = (socket, io) => async (data) => {
    try {
        const { listId, appMode } = data;
        const userId = socket.decoded._id;
        console.log("loadList: listId", listId, "userId:", userId, "appMode:", appMode);

        // Only allow users to load lists
        if (appMode !== 'user') {
            socket.emit(LIST_EVENTS.LOAD_LIST_ERROR, { message: "Lists are only available in user mode" });
            return;
        }

        const list = await databaseService.loadList(listId);
        if (!list) {
            socket.emit(LIST_EVENTS.LOAD_LIST_ERROR, { message: "List not found" });
            return;
        }

        // Verify ownership
        if (list.ownerId.toString() !== userId.toString()) {
            socket.emit(LIST_EVENTS.LOAD_LIST_ERROR, { message: "Unauthorized: You can only access your own lists" });
            return;
        }

        // Load progress for this list
        const progress = await UserListProgress.findOne({
            userId,
            listId
        });

        console.log(`[loadList] Found progress for user:`, progress ? 'YES' : 'NO');
        if (progress) {
            console.log(`[loadList] Progress summary:`, {
                vocabularyProgressCount: progress.vocabularyProgress.length,
                totalExercisesCompleted: progress.totalExercisesCompleted,
                overallProgress: progress.overallProgress
            });
        }

        // Transform vocabulary for frontend compatibility first
        const transformedList = vocabularyTransformer.transformDataForFrontend(list);

        // Add stats to vocabulary items
        const vocabularyWithStats = progress
            ? getVocabularyItemsWithStats(progress, transformedList.vocabulary)
            : transformedList.vocabulary;

        console.log(`[loadList] Vocabulary items with stats:`, {
            totalItems: vocabularyWithStats.length,
            firstItemStats: vocabularyWithStats[0]?.stats
        });

        const listWithStats = {
            ...transformedList,
            stats: progress ? {
                totalItems: progress.overallProgress.totalItems,
                masteredItems: progress.overallProgress.masteredItems,
                inProgressItems: progress.overallProgress.inProgressItems,
                notStartedItems: progress.overallProgress.notStartedItems,
                totalExercisesCompleted: progress.totalExercisesCompleted,
                lastPracticeAt: progress.lastPracticeAt,
                startedAt: progress.startedAt,
                completedAt: progress.completedAt
            } : null,
            vocabulary: vocabularyWithStats
        };

        socket.emit(LIST_EVENTS.LIST_LOADED, { list: listWithStats });

        // Trigger pre-generation for reading exercise if not already done (async, non-blocking)
        console.log("[loadList] Checking if reading exercise needs pre-generation");
        preGenerateListReadingExercise(
            userId,
            listId,
            socket.studyLanguage,
            socket.uiLanguage
        ).then((success) => {
            if (success) {
                console.log("[loadList] Reading exercise pre-generated for future use");
            }
        }).catch((error) => {
            console.error("[loadList] Error pre-generating reading exercise:", error);
        });
    } catch (error) {
        console.error("Error loading list:", error);
        socket.emit(LIST_EVENTS.LOAD_LIST_ERROR, { message: error.message || "Failed to load list" });
    }
};

const handleAddList = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { title, studyLanguage, knownLanguage, prompt, uploads, vocabulary } = data;

        console.log("addList:", { title, studyLanguage, knownLanguage, prompt, uploads: uploads?.length, vocabulary: vocabulary?.length });

        const newList = await databaseService.createList({
            title,
            studyLanguage,
            knownLanguage,
            ownerId: userId,
            prompt,
            uploads: uploads || [],
            vocabulary: vocabulary || null, // Pass vocabulary if provided
        });

        // Transform vocabulary for frontend compatibility
        const transformedList = vocabularyTransformer.transformDataForFrontend(newList);

        // Emit list added event
        socket.emit(LIST_EVENTS.LIST_ADDED, { listData: transformedList });
    } catch (error) {
        console.error("Error adding list:", error);
        socket.emit(LIST_EVENTS.ADD_LIST_ERROR, { message: error.message || "Failed to add list" });
    }
};

const handleGenerateListPreview = (socket, io) => async (data) => {
    try {
        const { studyLanguage, knownLanguage, prompt, uploads, vocabularyCount = 10 } = data;
        console.log("generateListPreview:", { studyLanguage, knownLanguage, prompt, uploads: uploads?.length, vocabularyCount });

        const vocabulary = await lessonBuilder.generateVocabTextOnlyFromPrompt(
            prompt,
            uploads || [],
            studyLanguage,
            knownLanguage,
            vocabularyCount
        );

        socket.emit(LIST_EVENTS.LIST_PREVIEW_GENERATED, { vocabulary });
    } catch (error) {
        console.error("Error generating list preview:", error);
        socket.emit(LIST_EVENTS.GENERATE_LIST_PREVIEW_ERROR, { message: error.message || "Failed to generate list preview" });
    }
};

const handleGenerateTableOfContents = (socket, io) => async (data) => {
    try {
        const { studyLanguage, knownLanguage, prompt, topicCount, subtopicCount } = data;

        console.log("generateTableOfContents:", { studyLanguage, knownLanguage, prompt, topicCount, subtopicCount });

        const tableOfContents = await lessonBuilder.generateTableOfContents(
            studyLanguage,
            knownLanguage,
            prompt,
            topicCount,
            subtopicCount
        );

        socket.emit(LIST_EVENTS.TABLE_OF_CONTENTS_GENERATED, { tableOfContents });
    } catch (error) {
        console.error("Error generating table of contents:", error);
        socket.emit(LIST_EVENTS.GENERATE_TABLE_OF_CONTENTS_ERROR, { message: error.message || "Failed to generate table of contents" });
    }
};

const handleGenerateVocabularyForSubtopic = (socket, io) => async (data) => {
    try {
        const { chapterTitle, subchapterTitle, studyLanguage, knownLanguage, additionalPrompt, vocabularyCount = 10 } = data;
        console.log("generateVocabularyForSubtopic:", { chapterTitle, subchapterTitle, studyLanguage, knownLanguage, vocabularyCount });

        const vocabularyPage = await lessonBuilder.generateVocabularyForSubtopic(
            chapterTitle,
            subchapterTitle,
            studyLanguage,
            knownLanguage,
            additionalPrompt,
            vocabularyCount
        );

        socket.emit(LIST_EVENTS.VOCABULARY_FOR_SUBTOPIC_GENERATED, { vocabularyPage });
    } catch (error) {
        console.error("Error generating vocabulary for subtopic:", error);
        socket.emit(LIST_EVENTS.GENERATE_VOCABULARY_FOR_SUBTOPIC_ERROR, { message: error.message || "Failed to generate vocabulary for subtopic" });
    }
};

const handleDeleteList = (socket, io) => async (data) => {
    try {
        const { listId } = data;
        const userId = socket.decoded._id;
        console.log("deleteList:", { listId, userId });

        const result = await databaseService.deleteList(listId, userId);

        socket.emit(LIST_EVENTS.LIST_DELETED, { listId });
    } catch (error) {
        console.error("Error deleting list:", error);
        socket.emit(LIST_EVENTS.DELETE_LIST_ERROR, { message: error.message || "Failed to delete list" });
    }
};

// Vocabulary Books handlers (teacher mode)
const handleLoadListOfVocabularyBooks = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        console.log("loadListOfVocabularyBooks: userId:", userId);

        const vocabularyBooks = await databaseService.loadListOfVocabularyBooks(userId);
        socket.emit("listOfBooksLoaded", { books: vocabularyBooks });
    } catch (error) {
        console.error("Error loading vocabulary books:", error);
        socket.emit("loadBooksError", { message: error.message || "Failed to load vocabulary books" });
    }
};

const handleLoadVocabularyBook = (socket, io) => async (data) => {
    try {
        const { vocabularyBookId } = data;
        const userId = socket.decoded._id;
        console.log("loadVocabularyBook: vocabularyBookId:", vocabularyBookId, "userId:", userId);

        const book = await databaseService.loadBook(vocabularyBookId);
        console.log("Book loaded from database:", book ? "Found" : "Not found", book ? `with ${book.topics?.length || 0} topics` : "");
        
        if (!book) {
            console.log("Book not found, emitting error");
            socket.emit("loadVocabularyBookError", { message: "Book not found" });
            return;
        }

        // Verify ownership
        if (book.ownerId.toString() !== userId.toString()) {
            console.log("Ownership verification failed");
            socket.emit("loadVocabularyBookError", { message: "Unauthorized: You can only access your own books" });
            return;
        }

        console.log("Emitting vocabularyBookLoaded with book data");
        socket.emit("vocabularyBookLoaded", { vocabularyBook: book });
    } catch (error) {
        console.error("Error loading vocabulary book:", error);
        socket.emit("loadVocabularyBookError", { message: error.message || "Failed to load vocabulary book" });
    }
};

const handleDeleteVocabularyBook = (socket, io) => async (data) => {
    try {
        const { vocabularyBookId } = data;
        const userId = socket.decoded._id;
        console.log("deleteVocabularyBook:", { vocabularyBookId, userId });

        const result = await databaseService.deleteBook(vocabularyBookId, userId);

        socket.emit("bookDeleted", { bookId: vocabularyBookId });
    } catch (error) {
        console.error("Error deleting vocabulary book:", error);
        socket.emit("deleteBookError", { message: error.message || "Failed to delete vocabulary book" });
    }
};

// New book handlers
const handleCreateBook = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { title, description, studyLanguage, knownLanguage } = data;
        console.log("createBook:", { title, description, studyLanguage, knownLanguage });

        const newBook = await databaseService.createBook({
            title,
            description,
            studyLanguage,
            knownLanguage,
            ownerId: userId,
        });

        socket.emit("bookCreated", { bookData: newBook });
    } catch (error) {
        console.error("Error creating book:", error);
        socket.emit("createBookError", { message: error.message || "Failed to create book" });
    }
};

const handleAddTopicToBook = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { bookId, topicTitle, description } = data;
        console.log("addTopicToBook:", { bookId, topicTitle, description });

        const topic = await databaseService.addTopicToBook(bookId, topicTitle, description);
        
        socket.emit("topicAddedToBook", { bookId, topic });
    } catch (error) {
        console.error("Error adding topic to book:", error);
        socket.emit("addTopicError", { message: error.message || "Failed to add topic" });
    }
};

const handleAddSubtopicToBook = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { bookId, topicId, subtopicTitle, listData } = data;
        console.log("addSubtopicToBook:", { bookId, topicId, subtopicTitle, listData: !!listData });

        // First create the list for this subtopic
        const newList = await databaseService.createList({
            title: listData.title,
            studyLanguage: listData.studyLanguage,
            knownLanguage: listData.knownLanguage,
            ownerId: userId,
            prompt: listData.prompt,
            uploads: listData.uploads || [],
            vocabulary: listData.vocabulary || null,
        });

        // Then add the subtopic to the book
        const subtopic = await databaseService.addSubtopicToBook(bookId, topicId, subtopicTitle, newList._id);
        
        socket.emit("subtopicAddedToBook", { bookId, topicId, subtopic, listId: newList._id });
    } catch (error) {
        console.error("Error adding subtopic to book:", error);
        socket.emit("addSubtopicError", { message: error.message || "Failed to add subtopic" });
    }
};

const handleRemoveSubtopicFromBook = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { bookId, topicId, subtopicId } = data;
        console.log("removeSubtopicFromBook:", { bookId, topicId, subtopicId });

        const result = await databaseService.removeSubtopicFromBook(bookId, topicId, subtopicId, userId);
        
        socket.emit("subtopicRemovedFromBook", { bookId, topicId, subtopicId, deletedListId: result.deletedListId });
    } catch (error) {
        console.error("Error removing subtopic from book:", error);
        socket.emit("removeSubtopicError", { message: error.message || "Failed to remove subtopic" });
    }
};

const handleCreateBookFromVocabularyPages = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { title, description, studyLanguage, knownLanguage, vocabularyPages } = data;
        console.log("createBookFromVocabularyPages:", { title, description, studyLanguage, knownLanguage, pages: vocabularyPages?.length });

        // Create the book first
        const newBook = await databaseService.createBook({
            title,
            description,
            studyLanguage,
            knownLanguage,
            ownerId: userId,
        });

        // Process each vocabulary page as a topic with subtopics
        for (let pageIndex = 0; pageIndex < vocabularyPages.length; pageIndex++) {
            const page = vocabularyPages[pageIndex];
            
            // Add topic to the book
            const topic = await databaseService.addTopicToBook(
                newBook._id,
                page.chapterTitle || `Chapter ${pageIndex + 1}`,
                page.description || ""
            );

            // Create list for this subtopic
            const newList = await databaseService.createList({
                title: page.subchapterTitle || `${page.chapterTitle} - Content`,
                studyLanguage,
                knownLanguage,
                ownerId: userId,
                prompt: "", // No prompt for vocabulary pages
                uploads: [],
                vocabulary: page.vocabulary || []
            });

            // Add subtopic to the topic
            await databaseService.addSubtopicToBook(
                newBook._id,
                topic._id,
                page.subchapterTitle || `${page.chapterTitle} - Content`,
                newList._id
            );
        }

        // Load the complete book to return
        const completeBook = await databaseService.loadBook(newBook._id);

        socket.emit("bookCreated", { bookData: completeBook });
    } catch (error) {
        console.error("Error creating book from vocabulary pages:", error);
        socket.emit("createBookError", { message: error.message || "Failed to create book from vocabulary pages" });
    }
};

export default {
    handleLoadListOfLists,
    handleLoadList,
    handleAddList,
    handleDeleteList,
    handleGenerateListPreview,
    handleGenerateTableOfContents,
    handleGenerateVocabularyForSubtopic,
    handleLoadListOfVocabularyBooks,
    handleLoadVocabularyBook,
    handleDeleteVocabularyBook,
    handleCreateBook,
    handleCreateBookFromVocabularyPages,
    handleAddTopicToBook,
    handleAddSubtopicToBook,
    handleRemoveSubtopicFromBook,
};