//-----------------------------------
// chatSocketHandler.js

import { verifyTokenSocket } from "../utils/verifyToken.js";
import BotService from "../services/botService.js";

import { SETTINGS_EVENTS } from "./events/settingsEvents.js";
import { CHAT_EVENTS } from "./events/chatEvents.js";
import { CLASS_EVENTS } from "./events/classEvents.js";
import { LESSON_EVENTS } from "./events/lessonEvents.js";
import { ASSIGNMENT_EVENTS } from "./events/assignmentEvents.js";
import { LIST_EVENTS } from "./events/listEvents.js";
import { VOCABULARY_PRACTICE_EVENTS } from "./events/vocabularyPracticeEvents.js";
import { STATS_EVENTS } from "./events/statsEvents.js";
import { READING_EVENTS } from "./events/readingEvents.js";

import settingsHandler from "./handlers/settingsHandlers.js";
import chatHandlers from "./handlers/chatHandlers.js";
import classHandlers from "./handlers/classHandlers.js";
import lessonHandlers from "./handlers/lessonHandlers.js";
import assignmentHandlers from "./handlers/assignmentHandlers.js";
import listHandlers from "./handlers/listHandlers.js";
import vocabularyPracticeHandlers from "./handlers/vocabularyPracticeHandlers.js";
import statsHandlers from "./handlers/statsHandlers.js";
import readingHandlers from "./handlers/readingHandlers.js";


const socketHandler = (io) => {
  io.on("connection", (socket) => {
    console.log("New socket connection:", socket.id);
    socket.use(verifyTokenSocket(socket));
    // console.log("socket languages start:", socket.uiLanguage, socket.studyLanguage)
    // socket.on("connect", () => {
    console.log("connection, creating botService");
    socket.botService = new BotService();
    // Allow client to update study language dynamically
    socket.on(SETTINGS_EVENTS.UPDATE_STUDYLANGUAGE, settingsHandler.handleUpdateStudyLanguage(socket, io));

    // class management
    socket.on(CLASS_EVENTS.LOAD_LIST_OF_CLASSES, classHandlers.handleLoadListOfClasses(socket, io));
    socket.on(CLASS_EVENTS.ADD_CLASS, classHandlers.handleAddClass(socket, io));
    socket.on(CLASS_EVENTS.JOIN_CLASS, classHandlers.handleJoinClass(socket, io));
    socket.on(CLASS_EVENTS.LOAD_LIST_OF_STUDENTS, classHandlers.handleLoadListOfStudents(socket, io));
    socket.on(CLASS_EVENTS.REMOVE_STUDENT_FROM_CLASS, classHandlers.handleRemoveStudentFromClass(socket, io));
    socket.on(CLASS_EVENTS.LOAD_CLASS, classHandlers.handleLoadClass(socket, io));
    socket.on(CLASS_EVENTS.DELETE_CLASS, classHandlers.handleDeleteClass(socket, io));

    // Lesson management socket events
    socket.on(LESSON_EVENTS.LOAD_LIST_OF_LESSONS, lessonHandlers.handleLoadListOfLessons(socket, io));
    socket.on(LESSON_EVENTS.GENERATE_TABLE_OF_CONTENTS, lessonHandlers.handleGenerateTableOfContents(socket, io));
    socket.on(LESSON_EVENTS.GENERATE_LESSON_PREVIEW, lessonHandlers.handleGenerateLessonPreview(socket, io));
    socket.on(LESSON_EVENTS.GENERATE_CONJUGATIONS, lessonHandlers.handleGenerateConjugations(socket, io));
    socket.on(LESSON_EVENTS.GENERATE_EXAMPLE_SENTENCES, lessonHandlers.handleGenerateExampleSentences(socket, io));
    socket.on(LESSON_EVENTS.ADD_LESSON, lessonHandlers.handleAddLesson(socket, io));
    socket.on(LESSON_EVENTS.LOAD_LESSON, lessonHandlers.handleLoadLesson(socket, io));
    socket.on(LESSON_EVENTS.LOAD_LESSON_VOCABULARY, lessonHandlers.handleLoadLessonVocabulary(socket, io));
    socket.on(LESSON_EVENTS.UPDATE_LESSON, lessonHandlers.handleUpdateLesson(socket, io));
    socket.on(LESSON_EVENTS.DELETE_LESSON, lessonHandlers.handleDeleteLesson(socket, io));
    socket.on(LESSON_EVENTS.ADD_VOCABULARY_TO_LESSON, lessonHandlers.handleAddVocabularyToLesson(socket, io));
    socket.on(LESSON_EVENTS.UPDATE_VOCABULARY_ITEM, lessonHandlers.handleUpdateVocabularyItem(socket, io));
    socket.on(LESSON_EVENTS.DELETE_VOCABULARY_ITEM, lessonHandlers.handleDeleteVocabularyItem(socket, io));
    socket.on(LESSON_EVENTS.ASSIGN_LESSON_TO_CLASS, lessonHandlers.handleAssignLessonToClass(socket, io));

    // Assignment management socket events
    socket.on(ASSIGNMENT_EVENTS.UPDATE_ASSIGNMENT_STATUS, assignmentHandlers.handleUpdateAssignmentStatus(socket, io));
    socket.on(ASSIGNMENT_EVENTS.DELETE_ASSIGNMENT, assignmentHandlers.handleDeleteAssignment(socket, io));
    socket.on(ASSIGNMENT_EVENTS.LOAD_LIST_OF_ASSIGNMENTS, assignmentHandlers.handleLoadListOfAssignments(socket, io));
    socket.on(ASSIGNMENT_EVENTS.LOAD_ASSIGNMENT, assignmentHandlers.handleLoadAssignment(socket, io));

    // List management socket events
    socket.on(LIST_EVENTS.LOAD_LIST_OF_LISTS, listHandlers.handleLoadListOfLists(socket, io));
    socket.on(LIST_EVENTS.LOAD_LIST, listHandlers.handleLoadList(socket, io));
    socket.on(LIST_EVENTS.ADD_LIST, listHandlers.handleAddList(socket, io));
    socket.on(LIST_EVENTS.DELETE_LIST, listHandlers.handleDeleteList(socket, io));
    socket.on(LIST_EVENTS.GENERATE_TABLE_OF_CONTENTS, listHandlers.handleGenerateTableOfContents(socket, io));
    socket.on(LIST_EVENTS.GENERATE_LIST_PREVIEW, listHandlers.handleGenerateListPreview(socket, io));
    socket.on(LIST_EVENTS.GENERATE_VOCABULARY_FOR_SUBTOPIC, listHandlers.handleGenerateVocabularyForSubtopic(socket, io));
    
    // Books (teacher mode)
    socket.on("loadListOfBooks", listHandlers.handleLoadListOfVocabularyBooks(socket, io));
    socket.on("createBook", listHandlers.handleCreateBook(socket, io));
    socket.on("createBookFromVocabularyPages", listHandlers.handleCreateBookFromVocabularyPages(socket, io));
    socket.on("loadVocabularyBook", listHandlers.handleLoadVocabularyBook(socket, io));
    socket.on("deleteBook", listHandlers.handleDeleteVocabularyBook(socket, io));
    socket.on("addTopicToBook", listHandlers.handleAddTopicToBook(socket, io));

    // Stats socket events
    socket.on(STATS_EVENTS.LOAD_CLASSIFIED_VOCABULARY, statsHandlers.handleLoadClassifiedVocabulary(socket, io));
    socket.on(STATS_EVENTS.LOAD_RANK_INFO, statsHandlers.handleLoadRankInfo(socket, io));
    socket.on(STATS_EVENTS.LOAD_RANK_LEADERBOARD, statsHandlers.handleLoadRankLeaderboard(socket, io));

    // Chat event handlers
    socket.on(CHAT_EVENTS.START_CHAT_SESSION, chatHandlers.handleStartChatSession(socket, io));
    socket.on(CHAT_EVENTS.RESET_CHAT_HISTORY, chatHandlers.handleResetChatHistory(socket, io));
    socket.on(CHAT_EVENTS.AUDIO_MESSAGE, chatHandlers.handleAudioMessage(socket, io));
    socket.on(CHAT_EVENTS.TEXT_MESSAGE, chatHandlers.handleTextMessage(socket, io));
    socket.on(CHAT_EVENTS.TRANSLATE_MESSAGE, chatHandlers.handleTranslateMessage(socket, io));
    socket.on(CHAT_EVENTS.EXPLAIN_WORD, chatHandlers.handleExplainWord(socket, io));
    socket.on(CHAT_EVENTS.GENERATE_SUGGESTIONS, chatHandlers.handleGenerateSuggestions(socket, io));
    // vocabChat
    socket.on(CHAT_EVENTS.UPDATE_VOCAB_CHAT_SESSION_THRESHOLDS, chatHandlers.handleUpdateVocabChatSessionThresholds(socket, io));
    socket.on(CHAT_EVENTS.END_VOCAB_CHAT_SESSION, chatHandlers.handleEndVocabChatSession(socket, io));
    socket.on(CHAT_EVENTS.FINISH_VOCAB_CHAT_SESSION, chatHandlers.handleFinishVocabChatSession(socket, io));

    // vocabulary handlers
    socket.on(VOCABULARY_PRACTICE_EVENTS.START_PRACTICE_SESSION, vocabularyPracticeHandlers.handleStartPracticeSession(socket, io));
    socket.on(VOCABULARY_PRACTICE_EVENTS.START_LIST_PRACTICE_SESSION, vocabularyPracticeHandlers.handleStartListPracticeSession(socket, io));
    socket.on(VOCABULARY_PRACTICE_EVENTS.EVALUATE_EXERCISE_ANSWER, vocabularyPracticeHandlers.handleEvaluateExerciseAnswer(socket, io));

    // reading exercise event handlers
    socket.on(READING_EVENTS.START_READING_EXERCISE, readingHandlers.handleStartReadingExercise(socket, io));
    socket.on(READING_EVENTS.EXPLAIN_WORD_IN_READING, readingHandlers.handleExplainWordInReading(socket, io));
    socket.on(READING_EVENTS.TRANSLATE_SENTENCE_IN_READING, readingHandlers.handleTranslateSentenceInReading(socket, io));
    socket.on(READING_EVENTS.PRONOUNCE_SENTENCE_IN_READING, readingHandlers.handlePronounceSentenceInReading(socket, io));
    socket.on(READING_EVENTS.EVALUATE_READING_ANSWER, readingHandlers.handleEvaluateReadingAnswer(socket, io));
    socket.on(READING_EVENTS.COMPLETE_READING_EXERCISE, readingHandlers.handleCompleteReadingExercise(socket, io));

    // });
  });
};
export default socketHandler;
