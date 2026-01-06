import { LIST_EVENTS } from "../events/listEvents.js";
import databaseService from "../../services/databaseService.js";
import lessonBuilder from "../../services/lessonBuilder.js";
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

                // Add stats to vocabulary items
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

        // Add stats to list and vocabulary items
        const vocabularyWithStats = progress
            ? getVocabularyItemsWithStats(progress, list.vocabulary)
            : list.vocabulary;

        console.log(`[loadList] Vocabulary items with stats:`, {
            totalItems: vocabularyWithStats.length,
            firstItemStats: vocabularyWithStats[0]?.stats
        });

        const listWithStats = {
            ...list,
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

        socket.emit(LIST_EVENTS.LIST_ADDED, { listData: newList });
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

export default {
    handleLoadListOfLists,
    handleLoadList,
    handleAddList,
    handleDeleteList,
    handleGenerateListPreview,
    handleGenerateTableOfContents,
};