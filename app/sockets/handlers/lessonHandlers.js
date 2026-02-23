import { LESSON_EVENTS } from "../events/lessonEvents.js";
import databaseService from "../../services/databaseService.js";
import lessonBuilder from "../../services/lessonBuilder.js";
import vocabularyTransformer from "../../utils/vocabularyTransformer.js";

const handleLoadListOfLessons = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        console.log("loadListOfLessons for userId:", userId);
        const lessons = await databaseService.loadListOfLessons(userId);
        socket.emit(LESSON_EVENTS.LIST_OF_LESSONS_LOADED, { lessons });
    } catch (error) {
        console.error("Error loading lessons:", error);
        socket.emit(LESSON_EVENTS.LOAD_LIST_OF_LESSONS_ERROR, { message: "Failed to load lessons." });
    }
};

const handleGenerateLessonPreview = (socket, io) => async (data) => {
    try {
        const { studyLanguage, knownLanguage, prompt, uploads, vocabularyCount } = data;

        console.log("generateLessonPreview:", { studyLanguage, knownLanguage, prompt, uploads: uploads?.length, vocabularyCount });

        const provisionalVocab = await lessonBuilder.generateVocabTextOnlyFromPrompt(
            prompt,
            uploads || [],
            studyLanguage,
            knownLanguage,
            vocabularyCount
        );

        socket.emit(LESSON_EVENTS.LESSON_PREVIEW_GENERATED, { vocabulary: provisionalVocab });
    } catch (error) {
        console.error("Error generating lesson preview:", error);
        socket.emit(LESSON_EVENTS.GENERATE_LESSON_PREVIEW_ERROR, { message: error.message || "Failed to generate preview" });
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

        console.log("=== Generated Table of Contents ===");
        console.log(tableOfContents);
        console.log("=== End Table of Contents ===");

        socket.emit(LESSON_EVENTS.TABLE_OF_CONTENTS_GENERATED, { tableOfContents });
    } catch (error) {
        console.error("Error generating table of contents:", error);
        socket.emit(LESSON_EVENTS.GENERATE_TABLE_OF_CONTENTS_ERROR, { message: error.message || "Failed to generate table of contents" });
    }
};

const handleGenerateConjugations = (socket, io) => async (data) => {
    try {
        const { verbs, tense, studyLanguage, knownLanguage } = data;

        console.log("generateConjugations:", { verbs: verbs?.length, tense, studyLanguage, knownLanguage });

        const conjugations = await lessonBuilder.generateVerbConjugations(
            verbs,
            tense,
            studyLanguage,
            knownLanguage
        );

        console.log("=== Generated Conjugations ===");
        console.log(JSON.stringify(conjugations, null, 2));
        console.log("=== End Conjugations ===");

        socket.emit(LESSON_EVENTS.CONJUGATIONS_GENERATED, { conjugations });
    } catch (error) {
        console.error("Error generating conjugations:", error);
        socket.emit(LESSON_EVENTS.GENERATE_CONJUGATIONS_ERROR, { message: error.message || "Failed to generate conjugations" });
    }
};

const handleGenerateExampleSentences = (socket, io) => async (data) => {
    try {
        const { vocabItems, prompt, studyLanguage, knownLanguage } = data;

        console.log("generateExampleSentences:", { vocabItems: vocabItems?.length, prompt, studyLanguage, knownLanguage });

        const examples = await lessonBuilder.generateExampleSentences(
            vocabItems,
            prompt,
            studyLanguage,
            knownLanguage
        );

        console.log("=== Generated Example Sentences ===");
        console.log(JSON.stringify(examples, null, 2));
        console.log("=== End Example Sentences ===");

        socket.emit(LESSON_EVENTS.EXAMPLE_SENTENCES_GENERATED, { examples });
    } catch (error) {
        console.error("Error generating example sentences:", error);
        socket.emit(LESSON_EVENTS.GENERATE_EXAMPLE_SENTENCES_ERROR, { message: error.message || "Failed to generate example sentences" });
    }
};

const handleAddLesson = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { title, studyLanguage, knownLanguage, prompt, uploads, vocabulary } = data;

        console.log("addLesson:", { title, studyLanguage, knownLanguage, prompt, uploads: uploads?.length, vocabulary: vocabulary?.length });

        const newLesson = await databaseService.createLesson({
            title,
            studyLanguage,
            knownLanguage,
            ownerId: userId,
            prompt,
            uploads: uploads || [],
            vocabulary: vocabulary || null, // Pass vocabulary if provided
        });

        // Transform vocabulary for frontend compatibility
        const transformedLesson = vocabularyTransformer.transformDataForFrontend(newLesson);
        socket.emit(LESSON_EVENTS.LESSON_ADDED, { lessonData: transformedLesson });
    } catch (error) {
        console.error("Error adding lesson:", error);
        socket.emit(LESSON_EVENTS.ADD_LESSON_ERROR, { message: error.message || "Failed to add lesson" });
    }
};

const handleLoadLesson = (socket, io) => async (data) => {
    try {
        const { lessonId } = data;
        console.log("loadLesson:", lessonId);
        const lesson = await databaseService.loadLesson(lessonId);

        if (!lesson) {
            socket.emit(LESSON_EVENTS.LOAD_LESSON_ERROR, { message: "Lesson not found" });
            return;
        }

        // Transform vocabulary for frontend compatibility
        const transformedLesson = vocabularyTransformer.transformDataForFrontend(lesson);
        socket.emit(LESSON_EVENTS.LESSON_LOADED, { lesson: transformedLesson });
    } catch (error) {
        console.error("Error loading lesson:", error);
        socket.emit(LESSON_EVENTS.LOAD_LESSON_ERROR, { message: "Failed to load lesson" });
    }
};

const handleLoadLessonVocabulary = (socket, io) => async (data) => {
    try {
        const { lessonId } = data;
        console.log("loadLessonVocabulary:", lessonId);
        const lesson = await databaseService.loadLessonVocabulary(lessonId);

        if (!lesson) {
            socket.emit(LESSON_EVENTS.LOAD_LESSON_VOCABULARY_ERROR, { message: "Lesson not found" });
            return;
        }

        // Transform vocabulary for frontend compatibility
        const transformedLesson = vocabularyTransformer.transformDataForFrontend(lesson);
        socket.emit(LESSON_EVENTS.LESSON_VOCABULARY_LOADED, { lesson: transformedLesson });
    } catch (error) {
        console.error("Error loading lesson vocabulary:", error);
        socket.emit(LESSON_EVENTS.LOAD_LESSON_VOCABULARY_ERROR, { message: "Failed to load lesson vocabulary" });
    }
};

const handleUpdateLesson = (socket, io) => async (data) => {
    try {
        const { lessonId, updates } = data;
        console.log("updateLesson:", lessonId, updates);

        const updatedLesson = await databaseService.updateLesson(lessonId, updates);

        if (!updatedLesson) {
            socket.emit(LESSON_EVENTS.UPDATE_LESSON_ERROR, { message: "Lesson not found" });
            return;
        }

        socket.emit(LESSON_EVENTS.LESSON_UPDATED, { lesson: updatedLesson });
    } catch (error) {
        console.error("Error updating lesson:", error);
        socket.emit(LESSON_EVENTS.UPDATE_LESSON_ERROR, { message: error.message || "Failed to update lesson" });
    }
};

const handleDeleteLesson = (socket, io) => async (data) => {
    try {
        const { lessonId } = data;
        console.log("deleteLesson:", lessonId);

        const deletedLesson = await databaseService.deleteLesson(lessonId);

        if (!deletedLesson) {
            socket.emit(LESSON_EVENTS.DELETE_LESSON_ERROR, { message: "Lesson not found" });
            return;
        }

        socket.emit(LESSON_EVENTS.LESSON_DELETED, { lessonId });
    } catch (error) {
        console.error("Error deleting lesson:", error);
        socket.emit(LESSON_EVENTS.DELETE_LESSON_ERROR, { message: error.message || "Failed to delete lesson" });
    }
};

const handleAddVocabularyToLesson = (socket, io) => async (data) => {
    try {
        const { lessonId, vocabularyItems } = data;
        console.log("addVocabularyToLesson:", lessonId, vocabularyItems?.length);

        const updatedLesson = await databaseService.addVocabularyToLesson(lessonId, vocabularyItems);

        // Transform vocabulary for frontend compatibility
        const transformedLesson = vocabularyTransformer.transformDataForFrontend(updatedLesson);
        socket.emit(LESSON_EVENTS.VOCABULARY_ADDED_TO_LESSON, { lesson: transformedLesson });
    } catch (error) {
        console.error("Error adding vocabulary to lesson:", error);
        socket.emit(LESSON_EVENTS.ADD_VOCABULARY_ERROR, { message: error.message || "Failed to add vocabulary" });
    }
};

const handleUpdateVocabularyItem = (socket, io) => async (data) => {
    try {
        const { lessonId, vocabularyItemId, updates } = data;
        console.log("updateVocabularyItem:", lessonId, vocabularyItemId);

        const updatedLesson = await databaseService.updateVocabularyItem(lessonId, vocabularyItemId, updates);

        // Transform vocabulary for frontend compatibility
        const transformedLesson = vocabularyTransformer.transformDataForFrontend(updatedLesson);
        socket.emit(LESSON_EVENTS.VOCABULARY_ITEM_UPDATED, { lesson: transformedLesson });
    } catch (error) {
        console.error("Error updating vocabulary item:", error);
        socket.emit(LESSON_EVENTS.UPDATE_VOCABULARY_ITEM_ERROR, { message: error.message || "Failed to update vocabulary item" });
    }
};

const handleDeleteVocabularyItem = (socket, io) => async (data) => {
    try {
        const { lessonId, vocabularyItemId } = data;
        console.log("deleteVocabularyItem:", lessonId, vocabularyItemId);

        const updatedLesson = await databaseService.deleteVocabularyItem(lessonId, vocabularyItemId);

        socket.emit(LESSON_EVENTS.VOCABULARY_ITEM_DELETED, { lessonId, vocabularyItemId });
    } catch (error) {
        console.error("Error deleting vocabulary item:", error);
        socket.emit(LESSON_EVENTS.DELETE_VOCABULARY_ITEM_ERROR, { message: error.message || "Failed to delete vocabulary item" });
    }
};

const handleAssignLessonToClass = (socket, io) => async (data) => {
    try {
        const { lessonId, classId, vocabulary, startDate, endDate } = data;
        console.log("assignLessonToClass:", lessonId, classId);

        const userId = socket.decoded._id;
        const assignment = await databaseService.assignLessonToClass({
            lessonId,
            classId,
            vocabulary,
            startDate,
            endDate,
            ownerId: userId
        });

        // Transform vocabulary for frontend compatibility
        const transformedAssignment = vocabularyTransformer.transformDataForFrontend(assignment);
        socket.emit(LESSON_EVENTS.LESSON_ASSIGNED, { assignment: transformedAssignment });
    } catch (error) {
        console.error("Error assigning lesson:", error);
        socket.emit(LESSON_EVENTS.ASSIGN_LESSON_ERROR, { message: error.message || "Failed to assign lesson" });
    }
};

export default {
    handleLoadListOfLessons,
    handleGenerateLessonPreview,
    handleGenerateTableOfContents,
    handleGenerateConjugations,
    handleGenerateExampleSentences,
    handleAddLesson,
    handleLoadLesson,
    handleLoadLessonVocabulary,
    handleUpdateLesson,
    handleDeleteLesson,
    handleAddVocabularyToLesson,
    handleUpdateVocabularyItem,
    handleDeleteVocabularyItem,
    handleAssignLessonToClass,
};