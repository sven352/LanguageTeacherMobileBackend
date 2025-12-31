//-----------------------------------
// chatSocketHandler.js

import spawn from "child_process";
import { verifyTokenSocket } from "../utils/verifyToken.js";
import TranscriptionService from "../services/transcriptionService.js";
import BotService from "../services/botService.js";
import TranslationService from "../services/translationService.js";
import { Message, AudioMessage } from "../models/messageModel.js"; // Adjust the path as necessary
import SpeechService from "../services/speechService.js";
// import VocabularyService from "../services/vocabularyService.js";
import dbService from "../services/dbService.js";
import ExerciseBuilder from "../services/exerciseBuilder.js";
import ExerciseBuilderNew from "../services/exerciseBuilderNew.js";
import AssignmentExerciseBuilder from "../services/AssignmentExerciseBuilder.js";
import SessionExerciseBuilder from "../services/SessionExerciseBuilder.js";
import { calculateAssignmentStats, getVocabularyItemsWithStats, calculateClassAssignmentStats, getVocabularyItemsWithClassStats } from "../utils/assignmentStats.js";
// import exerciseGenerator from "../services/tutor/nodes/exerciseGenerator.js";
import {chunkArray} from "../utils/helper.js";
// import generateExercisesForChunk from "../services/tutor/nodes/exerciseChunkGenerator.js";
import generateWordExercises from "../services/tutor/nodes/generateWordExercises.js";
import generateSentenceExercises from "../services/tutor/nodes/generateSentenceExercises.js";
import Exercise from "../models/exerciseModel.js";
import StudentAssignmentProgress from "../models/assignments/StudentAssignmentProgress.js";
import ExerciseResult from "../models/assignments/ExerciseResult.js";
import Assignment from "../models/assignments/assignments.js"; 
import { List, UserListProgress, ListReadingProgress } from "../models/lists/index.js";
import VocabularyUsageLog from "../models/VocabularyUsageLog.js";
import { merge } from "openai/internal/qs/utils.mjs";
import evaluateUserAnswer from "../services/tutor/nodes/evaluateUserAnswer.js";
import databaseService from '../services/databaseService.js'; // default export
import lessonBuilder from '../services/lessonBuilder.js';
import { ObjectId } from "mongodb";
import vocabularyGeneration from "../services/tutor/nodes/vocabularyGeneration.js";
import topicUpload from "../services/tutor/nodes/topicUpload.js";
import ReadingExerciseProgress from "../models/assignments/ReadingExerciseProgress.js";
import evaluateVocabularyUsage from "../services/evaluateVocabularyUsage.js";
// console.log("Initializing chatSocketHandler");
// import processText from '../utils/processText.js';
const transcriptionService = new TranscriptionService();

// TODO Avoid Data Leakage Between Users: Ensure that user-specific data is properly isolated, especially in socket handlers!!!!!

// Cache for getClassifiedVocabulary to prevent duplicate rapid-fire calls
const classifiedVocabCache = new Map();
const CACHE_TTL = 2000; // 2 seconds

const chatSocketHandler = (socket) => {
  socket.use(verifyTokenSocket(socket));
  // console.log("socket languages start:", socket.uiLanguage, socket.studyLanguage)
  socket.on("connect", () => {
    console.log("connection, creating botService");
    socket.botService = new BotService();
  });
  
  // Allow client to update study language dynamically
  socket.on("updateStudyLanguage", (data) => {
    const { studyLanguage } = data;
    if (studyLanguage) {
      console.log(`[updateStudyLanguage] Updating from ${socket.studyLanguage} to ${studyLanguage}`);
      socket.studyLanguage = studyLanguage;
      if (socket.botService) {
        socket.botService.studyLanguage = studyLanguage;
      }
      socket.emit("studyLanguageUpdated", { studyLanguage });
    }
  });
  
  socket.on("startSession", async (data) => {
    console.log("[startSession] Starting new session:", data);
    const { 
      roleplayActive, 
      assignmentVocabMode, 
      practiceContext,
      selectedVocabularyIds, 
      minTurns, 
      minVocabUsed,
      studyLanguage 
    } = data;
    
    // If studyLanguage is provided in the request, update socket immediately
    if (studyLanguage && studyLanguage !== socket.studyLanguage) {
      console.log(`[startSession] Updating studyLanguage from ${socket.studyLanguage} to ${studyLanguage}`);
      socket.studyLanguage = studyLanguage;
    }
    
    // Update bot service with current user context
    socket.botService.uiLanguage = socket.uiLanguage;
    socket.botService.studyLanguage = socket.studyLanguage;
    socket.botService.userName = socket.decoded.username;
    
    // Reset history (this will also reset mode unless roleplay is active)
    socket.botService.resetHistory();
    
    // Set roleplay state
    socket.botService.roleplay.active = roleplayActive;
    
    console.log("[startSession] Languages set - UI:", socket.uiLanguage, "Study:", socket.studyLanguage);
    console.log("[startSession] Mode before vocab check:", socket.botService.mode); 

    // Initialize vocabulary practice session if in vocab mode
    if (assignmentVocabMode && practiceContext && selectedVocabularyIds) {
      try {
        console.log("[VocabSession] Starting vocabulary practice session", {
          practiceContext,
          vocabCount: selectedVocabularyIds.length,
          minTurns,
          minVocabUsed,
        });

        // Route based on practice context type
        let vocabularyItems;
        
        if (practiceContext.type === 'assignment') {
          const { assignmentId } = practiceContext;
          
          // Load assignment and vocabulary items
          const assignment = await Assignment.findById(assignmentId).lean();
          if (!assignment) {
            socket.emit("practiceSessionError", { message: "Assignment not found" });
            return;
          }

          // Filter vocabulary items (includes all assignment vocabulary)
          vocabularyItems = assignment.vocabulary.filter((item) =>
            selectedVocabularyIds.includes(item._id.toString())
          );
        } else if (practiceContext.type === 'list') {
          const { listId, userId } = practiceContext;
          
          // Load list and vocabulary items
          const list = await List.findById(listId).lean();
          if (!list) {
            socket.emit("practiceSessionError", { message: "List not found" });
            return;
          }

          // Filter vocabulary items
          vocabularyItems = list.vocabulary.filter((item) =>
            selectedVocabularyIds.includes(item._id.toString())
          );
        } else {
          socket.emit("practiceSessionError", { message: "Unknown practice context type" });
          return;
        }

        // Initialize vocab session tracking
        socket.vocabSession = {
          sessionId: `vocab-${Date.now()}-${socket.decoded._id}`,
          practiceContext: practiceContext,
          vocabularyItems: vocabularyItems,
          usedVocabIds: new Set(),
          turnCount: 0,
          minTurns: minTurns || 10,
          minVocabUsed: minVocabUsed || Math.max(5, Math.ceil(vocabularyItems.length * 0.6)),
          studentId: socket.decoded._id,
          startedAt: new Date(),
          hasEmittedEligible: false,
        };

        // Configure bot service for vocabulary mode
        const vocabWords = vocabularyItems
          .map((item) => item.studyLanguageText)
          .join(", ");
        
        console.log("[VocabSession] Switching to vocabMode from:", socket.botService.mode);
        socket.botService.mode = "vocabMode";
        socket.botService.vocabWords = vocabWords;

        console.log("[VocabSession] Session initialized:", {
          sessionId: socket.vocabSession.sessionId,
          mode: socket.botService.mode,
          vocabCount: vocabularyItems.length,
          vocabWords: vocabWords.substring(0, 100) + "...",
        });

        // Send bot greeting message to start the conversation
        try {
          const greetingPrompt = `Hello!`;
          
          // Use conversation method to generate greeting
          await socket.botService.conversation(greetingPrompt, socket);
          
          console.log("[VocabSession] Sent greeting message");
        } catch (error) {
          console.error("[VocabSession] Error sending greeting:", error);
        }
      } catch (error) {
        console.error("[VocabSession] Error starting session:", error);
        socket.emit("practiceSessionError", { 
          message: "Failed to start vocabulary practice session" 
        });
      }
    } else {
      // Ensure normal chat mode is set when not in vocab mode
      console.log("[startSession] Normal chat mode - ensuring default settings");
      socket.botService.mode = "grammarCorrection";
      socket.botService.vocabWords = undefined;
      
      // Clean up any existing vocab session
      if (socket.vocabSession) {
        console.log("[startSession] Cleaning up previous vocab session");
        delete socket.vocabSession;
      }
    }
    
    console.log(
      "[startSession] Final state - Languages:",
      "UI:", socket.uiLanguage, "/", socket.botService.uiLanguage,
      "Study:", socket.studyLanguage, "/", socket.botService.studyLanguage,
      "User:", socket.botService.userName,
      "Mode:", socket.botService.mode,
      "Roleplay:", roleplayActive,
      "VocabMode:", assignmentVocabMode
    );
  });
  socket.on("resetChatHistory", async () => {
    console.log("[resetChatHistory] Resetting chat history");
    if (!socket.botService) {
      console.log("[resetChatHistory] BotService not found, creating new instance");
      socket.botService = new BotService();
      socket.botService.uiLanguage = socket.uiLanguage;
      socket.botService.studyLanguage = socket.studyLanguage;
      socket.botService.userName = socket.decoded.username;
    }
    
    // Reset history (this will reset mode to default unless in roleplay)
    socket.botService.resetHistory();
    
    // Clean up vocab session if exists
    if (socket.vocabSession) {
      console.log("[resetChatHistory] Cleaning up vocab session");
      delete socket.vocabSession;
    }
    
    console.log("[resetChatHistory] State after reset - Mode:", socket.botService.mode, "Roleplay:", socket.botService.roleplay.active);
    
    if (socket.botService.roleplay.active) {
      socket.emit("tasksReset");
    }
    socket.emit("chatHistoryReset");
  });

  socket.on("audioMessage", async (data) => {
    const { messageId, audioData, exerciseId, getTranscription, fileExtension, language, prompt } = data;
    const extension = fileExtension || '.m4a'; // Default to .m4a if not provided
    // Use provided language or fall back to socket's studyLanguage for exercise transcriptions
    const transcriptionLanguage = language || (getTranscription ? socket.studyLanguage : null);
    console.log("audioMessage received - messageId:", messageId, "exerciseId:", exerciseId, "hasAudioData:", !!audioData, "audioDataSize:", audioData?.byteLength || 0, "format:", extension, "language:", transcriptionLanguage, "prompt:", prompt);
    
    if (!audioData) {
      console.error("No audioData provided in audioMessage event");
      socket.emit("message", {
        messageId: messageId,
        exerciseId: exerciseId,
        sender: "system",
        text: "Error: No audio data received",
      });
      return;
    }
    
    if (audioData.byteLength === 0) {
      console.error("Empty audioData buffer received");
      socket.emit("message", {
        messageId: messageId,
        exerciseId: exerciseId,
        sender: "system",
        text: "Error: Empty audio file",
      });
      return;
    }
    
    let transcript = "";
    let transcriptionFailed = false;
    try {
      transcript = await transcriptionService.transcribe(audioData, extension, transcriptionLanguage, prompt);
      console.log("transcript", transcript);
    } catch (error) {
      console.error("Error during transcription:", error);
      transcriptionFailed = true;
      
      // For exercises, emit with transcriptionFailed flag so frontend can handle it
      // For chat, emit error message
      if (getTranscription) {
        socket.emit("message", {
          messageId: messageId,
          exerciseId: exerciseId,
          sender: "system",
          text: "",
          transcriptionFailed: true,
          error: "Transcription failed. Please try again.",
        });
      } else {
        // For chat, emit error notification instead of cluttering chat with system messages
        socket.emit("transcriptionError", {
          messageId: messageId,
          error: "Audio Transcription failed. Please try again or try writing your message.",
        });
      }
      return;
    }
    
    // Determine correct MIME type for audio data URL based on file extension
    let mimeType = 'audio/mpeg'; // default
    switch (extension) {
      case '.m4a':
      case '.mp4':
        mimeType = 'audio/mp4';
        break;
      case '.webm':
        mimeType = 'audio/webm';
        break;
      case '.ogg':
      case '.oga':
        mimeType = 'audio/ogg';
        break;
      case '.wav':
        mimeType = 'audio/wav';
        break;
      case '.mp3':
        mimeType = 'audio/mpeg';
        break;
    }
    
    const audioBuffer = Buffer.from(audioData);
    const base64 = audioBuffer.toString("base64");
    socket.emit("message", {
      messageId: messageId,
      exerciseId: exerciseId, // Pass through exerciseId for routing to correct component
      sender: "user",
      blobUrl: `data:${mimeType};base64,${base64}`,
      text: transcript,
    });
    
    // Only continue with bot conversation if not just transcribing for exercises
    let botResponse = null;
    if (!getTranscription) {
      botResponse = await socket.botService.conversation(transcript, socket);
      console.log("[audioMessage] Bot response received, length:", botResponse?.length);
    }

    // Only save messages for chat (not for exercise transcriptions)
    if (!getTranscription && messageId) {
      //SAVE TRANSCRIPTED MESSAGES USER AND AUDIO MESSAGE
      const message = new Message({
        user_Id: socket.decoded._id,
        username: socket.decoded.username,
        chatId: socket.id,
        messageId: messageId,
        text: transcript,
        role: "user",
        language: socket.studyLanguage,
      });
      const audioMessage = new AudioMessage({
        user_Id: socket.decoded._id,
        username: socket.decoded.username,
        chatId: socket.id,
        messageId: messageId,
        text: transcript,
        role: "user",
        language: socket.studyLanguage,
        audioData: audioData,
      });
      console.log("saving ************");
      await message.save();
      await audioMessage.save();
      console.log("saved ************");
      
      // Track speaking words for rank system if in vocab session (speaking practice)
      if (socket.vocabSession) {
        try {
          const { countWords, capWordCount } = await import('../utils/rankSystem.js');
          const wordCount = capWordCount(countWords(transcript));
          
          if (wordCount > 0) {
            if (socket.vocabSession.practiceContext.type === 'assignment') {
              const studentProgress = await StudentAssignmentProgress.findOne({
                studentId: socket.vocabSession.studentId,
                assignmentId: socket.vocabSession.practiceContext.assignmentId
              });
              
              if (studentProgress) {
                studentProgress.addSpeakingWords(wordCount);
                await studentProgress.save();
                console.log(`[audioMessage] Tracked ${wordCount} speaking words for assignment`);
              }
            } else if (socket.vocabSession.practiceContext.type === 'list') {
              let userProgress = await UserListProgress.findOne({
                userId: socket.vocabSession.studentId,
                listId: socket.vocabSession.practiceContext.listId
              });
              
              if (!userProgress) {
                // Create new progress document if it doesn't exist
                const list = await List.findById(socket.vocabSession.practiceContext.listId);
                if (list) {
                  userProgress = new UserListProgress({
                    userId: socket.vocabSession.studentId,
                    listId: socket.vocabSession.practiceContext.listId,
                    vocabularyProgress: list.vocabulary.map(item => ({
                      vocabularyItemId: item._id,
                      status: 'not_started',
                      attemptsCount: 0,
                      correctCount: 0,
                      incorrectCount: 0
                    })),
                    overallProgress: {
                      totalItems: list.vocabulary.length,
                      masteredItems: 0,
                      inProgressItems: 0,
                      notStartedItems: list.vocabulary.length
                    }
                  });
                }
              }
              
              if (userProgress) {
                userProgress.addSpeakingWords(wordCount);
                await userProgress.save();
                console.log(`[audioMessage] Tracked ${wordCount} speaking words for list`);
              }
            }
          }
        } catch (error) {
          console.error("[audioMessage] Error tracking speaking words:", error);
        }
      }
    }

    // Evaluate vocabulary usage if in vocab practice mode (same as textMessage)
    console.log("[audioMessage] Checking vocab session:", {
      hasVocabSession: !!socket.vocabSession,
      hasBotResponse: !!botResponse,
    });
    if (socket.vocabSession && botResponse) {
      console.log("[audioMessage] Calling evaluateAndTrackVocabUsage...");
      await evaluateAndTrackVocabUsage(transcript, botResponse, socket);
    }
  });

  socket.on("textMessage", async (data) => {
    const { text, messageId } = data;
    console.log("text", text);
    console.log(socket.uiLanguage, socket.studyLanguage);
    const botResponse = await socket.botService.conversation(text, socket);
    console.log("[textMessage] Bot response received, length:", botResponse?.length);

    ///SAVE TEXT MESSAGES USER
    const message = new Message({
      user_Id: socket.decoded._id,
      username: socket.decoded.username,
      chatId: socket.id,
      messageId: messageId,
      text: text,
      role: "user",
      language: socket.studyLanguage, // TODO: get language from user"
    });
    console.log("******************* to save message");
    await message.save();

    // Track speaking words for rank system if in vocab session (speaking practice)
    if (socket.vocabSession) {
      try {
        const { countWords, capWordCount } = await import('../utils/rankSystem.js');
        const wordCount = capWordCount(countWords(text));
        
        if (wordCount > 0) {
          if (socket.vocabSession.practiceContext.type === 'assignment') {
            const studentProgress = await StudentAssignmentProgress.findOne({
              studentId: socket.vocabSession.studentId,
              assignmentId: socket.vocabSession.practiceContext.assignmentId
            });
            
            if (studentProgress) {
              studentProgress.addSpeakingWords(wordCount);
              await studentProgress.save();
              console.log(`[textMessage] Tracked ${wordCount} speaking words for assignment`);
            }
          } else if (socket.vocabSession.practiceContext.type === 'list') {
            let userProgress = await UserListProgress.findOne({
              userId: socket.vocabSession.studentId,
              listId: socket.vocabSession.practiceContext.listId
            });
            
            if (!userProgress) {
              // Create new progress document if it doesn't exist
              const list = await List.findById(socket.vocabSession.practiceContext.listId);
              if (list) {
                userProgress = new UserListProgress({
                  userId: socket.vocabSession.studentId,
                  listId: socket.vocabSession.practiceContext.listId,
                  vocabularyProgress: list.vocabulary.map(item => ({
                    vocabularyItemId: item._id,
                    status: 'not_started',
                    attemptsCount: 0,
                    correctCount: 0,
                    incorrectCount: 0
                  })),
                  overallProgress: {
                    totalItems: list.vocabulary.length,
                    masteredItems: 0,
                    inProgressItems: 0,
                    notStartedItems: list.vocabulary.length
                  }
                });
              }
            }
            
            if (userProgress) {
              userProgress.addSpeakingWords(wordCount);
              await userProgress.save();
              console.log(`[textMessage] Tracked ${wordCount} speaking words for list`);
            }
          }
        }
      } catch (error) {
        console.error("[textMessage] Error tracking speaking words:", error);
      }
    }

    // Evaluate vocabulary usage if in vocab practice mode
    console.log("[textMessage] Checking vocab session:", {
      hasVocabSession: !!socket.vocabSession,
      hasBotResponse: !!botResponse,
    });
    if (socket.vocabSession && botResponse) {
      console.log("[textMessage] Calling evaluateAndTrackVocabUsage...");
      await evaluateAndTrackVocabUsage(text, botResponse, socket);
    }
  });

  socket.on("translateMessage", async (data) => {
    const translationService = new TranslationService();
    const { text, messageId } = data;
    console.log("text", text);
    const translatedText = await translationService.translate(
      text,
      socket.uiLanguage
    );
    socket.emit("translated", { messageId: messageId, text: translatedText });
  });

  socket.on("explainWord", async (data) => {
    // const botService = new BotService(socket.uiLanguage, socket.studyLanguage);
    // const { message, word, messageId } = data;
    // const displayText = await botService.explainWord(message, word);
    socket.botService.uiLanguage = socket.uiLanguage;
    socket.botService.studyLanguage = socket.studyLanguage;
    const { message, word, messageId } = data;
    const displayText = await socket.botService.explainWord(message, word);
    socket.emit("wordExplained", {
      messageId: messageId,
      displayText: displayText,
      explainedWord: word,
    });
  });

  socket.on("giveSuggestion", async () => {
    const suggestions = await socket.botService.generateSuggestions();
    socket.emit("suggestions", {
      suggestions: suggestions,
    });
  });

  socket.on("createTopics", async (data) => {
    const { category } = data;
    const topicList = await socket.botService.generateTopics(category);
    socket.emit("topicsCreated", { topics: topicList });
  });

  socket.on("getRoleplayTasks", async (data) => {
    const { category, topic, subtopic } = data;
    const { roleplayTasks } = await socket.botService.generateRoleplayTasks(
      category,
      topic,
      subtopic
    );
    socket.botService.mode = "roleplay"; // TODO: does not exist yet
    socket.botService.roleplay.active = true;
    socket.botService.roleplay.tasks = roleplayTasks.join(" | ");
    socket.botService.roleplay.remainingTasks = roleplayTasks.slice(1);
    socket.botService.roleplay.intro = `${subtopic} (${topic})`; // roleplayIntro.replace('intro: ', '')
    socket.botService.roleplay.currentTask = roleplayTasks[0];
    socket.botService.roleplay.subtopic = subtopic;
    socket.botService.roleplay.topic = topic;
    socket.botService.roleplay.category = category;
    //   const roleplayTasks = [
    //     "Greet the ticket agent politely.",
    //     "Ask for a ticket to your destination",
    //     "Thank the agent and say goodbye."
    // ]
    // const intro = "You are at the train station and you want to buy a ticket to your destination. Here are your tasks:"
    socket.emit("roleplayTasksCreated", {
      roleplayTasks: roleplayTasks,
      roleplayIntro: `${subtopic} (${topic})`,
    });
  });

  socket.on("vocabularyAudio", async (data) => {
    const { vocAudioID, audioData, fileExtension } = data;
    const extension = fileExtension || '.m4a'; // Default to .m4a if not provided
    console.log("vocabularyAudio received - vocAudioID:", vocAudioID, "hasAudioData:", !!audioData, "audioDataSize:", audioData?.byteLength || 0, "format:", extension);
    
    if (!audioData || audioData.byteLength === 0) {
      console.error("Invalid audioData in vocabularyAudio event");
      socket.emit("message", {
        id: vocAudioID,
        sender: "system",
        blobUrl: "",
        text: "Error: Invalid audio data",
      });
      return;
    }
    
    const transcript = await transcriptionService.transcribe(audioData, extension, socket.studyLanguage);
    console.log("transcript", transcript);
    // const blobUrl = URL.createObjectURL(
    //   new Blob([audioData], { type: "audio/wav" })
    // );
    socket.emit("message", {
      id: vocAudioID,
      sender: "user",
      blobUrl: "",
      text: transcript,
    });
  });

  socket.on("requestVocabulary", async () => {
    console.log("Received requestVocabularyDB event from client"); // Debug log

    const dbServiceInstance = new dbService();
    try {
      console.log("Fetching vocabulary from the database..."); // Debug log
      const vocabulary = await dbServiceInstance.readVocabularyFromDB(
        socket.uiLanguage,
        socket.studyLanguage
      );
      console.log("Fetched vocabulary:", vocabulary); // Debug log
      socket.emit("vocabulary", { vocabulary: vocabulary });
    } catch (error) {
      console.error("Error handling requestVocabularyDB:", error);
      socket.emit("error", { message: "Failed to fetch vocabulary." });
    }
  });




// socket.on("requestExercisesNew", async (data) => {
//   try {
//     const {
//       array, // Array of full UserCorpusItem objects with selectedTranslations
//       topics,
//       cefr_levels,
//       studyLanguage,
//       contentType,
//       user_id,
//       tasks = [],
//       inputModalities = [],
//       outputModalities = [],
//       sessionId,
//       username,
//     } = data || {};

//     // Validate required fields
//     if (!array || !studyLanguage || !contentType || !user_id) {
//       throw new Error("Missing required fields: array, studyLanguage, contentType, or user_id");
//     }

//     console.log("Selected items comming from Frontend:", JSON.stringify(array, null, 2));

//     // Initialize ExerciseBuilderNew
//     const exerciseBuilder = new ExerciseBuilderNew(socket.uiLanguage || "en", studyLanguage, {user_id});

//     // Build exercises
//     const generatedExercises = await exerciseBuilder.buildExercises(array, {
//       tasks,
//       inputModalities,
//       outputModalities,
//       user_id
//     });

//     // console.log("Generated exercises:", JSON.stringify(generatedExercises, null, 2));

//     // Save exercises to database
//     const savedExercises = [];
//     for (const ex of generatedExercises) {
//       const newExercise = new Exercise({
//         user_id,
//         username: username || socket.decoded?.username,
//         exercise_session_id: ex.exercise_session_id,
//         corpus_id: array.find((item) => item.content.text === ex.question.text)?.corpus_id,
//         vocab_topic_id: contentType === "vocabulary" ? array[0].topic_ids[0] : null, // Use topic_ids instead
//         grammar_topic_id: contentType === "grammar" ? array[0].topic_ids[0] : null, // Use topic_ids instead
//         task: ex.task,
//         inputModality: ex.inputModality,
//         outputModality: ex.outputModality,
//         question: ex.question,
//       });
//       const savedDoc = await newExercise.save();
//       savedExercises.push(savedDoc);
//       // console.log("newExercise:", JSON.stringify(newExercise, null, 2));
//     }
   

//     // Send response
//     socket.emit("exercisesNew", {
//       message: "Exercises created successfully",
//       exercises: savedExercises,
//     });
//   } catch (error) {
//     console.error("Error generating exercises session:", error);
//     socket.emit("error", { message: `Error generating exercises: ${error.message}` });
//   }
// });



  // socket.on("requestExercises", async (data) => {
  //   try {
  //     // Extract parameters from client request
  //     // const { topics, tasks, inputModalities, outputModalities, sessionId, user_id, username } = data || {};

  //     const {
  //       // arrays
  //       tasks = [],
  //       inputModalities = [],
  //       outputModalities = [],
  //       // strings
  //       from,
  //       to,
  //     } = data;

  //     console.log("data", data);


  //     // Initialize your database service to fetch the vocabulary corpus
  //     const dbServiceInstance = new dbService();
  //     // Create an instance of the ExerciseGenerator
  //     const exerciseBuilder = new ExerciseBuilder(
  //       socket.uiLanguage,
  //       socket.studyLanguage,
  //     );

  //     // const vocabList = vocabularyList.filter(item => lectures.includes(Number(item.vocab_topic_id))); // this will give
  //     const userVocabAndPerformanceData = await dbServiceInstance.joinUserCorpusWithCorpus(1, socket.studyLanguage, socket.uiLanguage);
  //     console.log("userVocabAndPerformanceData", userVocabAndPerformanceData);
  //     let mergedItems;

  //     const hasExplicitConfig =
  //     tasks.length > 0 &&
  //     inputModalities.length > 0 &&
  //     outputModalities.length > 0 &&
  //     (from === "foreign" || from === "native") &&
  //     (to === "foreign" || to === "native");
      

  //     if (hasExplicitConfig) {
  //       //------------------------------------------------------
  //       //   (A) Skip chunking & generation. 
  //       //       Directly set the fields for each item.
  //       //------------------------------------------------------
  
  //       mergedItems = userVocabAndPerformanceData.map((item) => ({
  //         ...item,
  //         task: tasks[0],                   // e.g. 'translateSentence'
  //         inputModality: inputModalities[0],// e.g. 'text'
  //         outputModality: outputModalities[0], // e.g. 'keyboard' or 'audio'
  //         from,                             // e.g. 'native'
  //         to,                               // e.g. 'foreign'
  //       }));
  
  //     } else {
  //       //------------------------------------------------------
  //       //   (B) Generate exercises with AI
  //       //      
  //       //------------------------------------------------------
  
      
  //     //////// -------------------------- LET AI GENERATE EXERCISE CONFIGURATIONS ------------------------------------------
  //     //// ****** Step 3 to 9 is used for generating exercise configs like taks, inputModality, from, to, outputModality and answerOptions for the exercises ******
  //     // 3) Separate word items from sentence items


  //     const wordItems = userVocabAndPerformanceData.filter(
  //       (item) => item.is_sentence === false
  //     );
  //     const sentenceItems = userVocabAndPerformanceData.filter(
  //       (item) => item.is_sentence === true
  //     );
  
  //     // 4) Chunk both arrays
  //     const chunkSize = 2; // or 10, 20, etc.
  //     const wordDataChunks = chunkArray(wordItems, chunkSize);
  //     const sentenceDataChunks = chunkArray(sentenceItems, chunkSize);
  //     console.time("Exercise Generation Time");

  //     // 5) Prepare array of promises for WORDS
  //     const wordPromises = wordDataChunks.map((chunk) =>
  //       generateWordExercises(chunk, {
  //         configurable: {
  //           uiLanguage: socket.uiLanguage,
  //           studyLanguage: socket.studyLanguage,
  //           userId: socket.decoded._id,
  //         },
  //       })
  //     );

  //     // 6) Prepare array of promises for SENTENCES
  //     const sentencePromises = sentenceDataChunks.map((chunk) =>
  //       generateSentenceExercises(chunk, {
  //         configurable: {
  //           uiLanguage: socket.uiLanguage,
  //           studyLanguage: socket.studyLanguage,
  //           userId: socket.decoded._id,
  //         },
  //       })
  //     );


  //     // 7) Run them in parallel
  //     //    - wordPromises run in parallel among themselves
  //     //    - sentencePromises run in parallel among themselves
  //     // Then combine both arrays
  //     const [wordChunkResults, sentenceChunkResults] = await Promise.all([
  //       Promise.all(wordPromises),       // array of arrays for words
  //       Promise.all(sentencePromises),   // array of arrays for sentences
  //     ]);

  //     // 8) Flatten
  //     const allWordNewFields = wordChunkResults.flat();       // all word-level exercises
  //     const allSentenceNewFields = sentenceChunkResults.flat(); // all sentence-level exercises
  //     const allNewFields = [...allWordNewFields, ...allSentenceNewFields];

  //     console.timeEnd("Exercise Generation Time");

  //     // 9) Merge new fields back into original data
  //     mergedItems = userVocabAndPerformanceData.map((originalItem) => {
  //       const newFields = allNewFields.find(
  //         (nf) => nf.user_corpus_id === originalItem.user_corpus_id
  //       );
  //       if (!newFields) {
  //         // If no new fields found, return the original item
  //         return originalItem;
  //       }
  //       // Merge new fields except user_corpus_id
  //       const { user_corpus_id, ...rest } = newFields;
  //       return { ...originalItem, ...rest };
  //     });
  //   }

  //   const generatedExercises = await exerciseBuilder.BuildExercises(mergedItems);

  //     //////// --------------------------------------------------------------------------------------------
      
      
  //     // // ------------ TEST A SPECIFIC EXERCISE CONFIGURATION -------------------------
  //     // const testItem = [
  //     //   {
  //     //     user_corpus_id: 1,
  //     //     user_id: 1,
  //     //     attempts_easy: 0,
  //     //     attempts_medium: 0,
  //     //     attempts_hard: 0,
  //     //     score_easy: 0,
  //     //     score_medium: 0,
  //     //     score_hard: 0,
  //     //     overall_score: 0,
  //     //     report: null,
  //     //     status: 'not_started',
  //     //     last_review: null,
  //     //     study_language: 'fr',
  //     //     corpus_id: 1,
  //     //     vocab_topic_id: 1,
  //     //     grammar_topic_id: null,
  //     //     ui_vocabulary: 'Ich esse eine Pizza',
  //     //     study_vocabulary: 'Je mange une pizza',
  //     //     // ui_vocabulary: 'essen',
  //     //     // study_vocabulary: 'manger',
  //     //     audio: null,
  //     //     audio_translation: null,
  //     //     is_sentence: true,
  //     //     difficulty: 'easy',
  //     //     task: 'translateSentence',
  //     //     from: 'native',
  //     //     inputModality: 'text',
  //     //     to: 'foreign',
  //     //     outputModality: 'keyboard',

  //     //   }]

    
  //     // const generatedExercises = await exerciseBuilder.BuildExercises(testItem);

  //     // function mergeExercises(testItem, generatedExercises) {
  //     //   return testItem.map((item) => {
  //     //     // Find the matching generated exercise by `corpus_id`
  //     //     const generated = generatedExercises.find((ex) => ex.corpus_id === item.corpus_id);
      
  //     //     if (!generated) return item; // No match found, return original item
      
  //     //     // Merge generated exercise fields into testItem without duplicating primitive fields
  //     //     return {
  //     //       ...item,
  //     //       task: item.task || generated.task,
  //     //       inputModality: item.inputModality || generated.inputModality,
  //     //       outputModality: item.outputModality || generated.outputModality,
  //     //       question: generated.question, // Replace question entirely
  //     //       exercise_session_id: generated.exercise_session_id, // Replace session ID
  //     //     };
  //     //   });
  //     // }
      
  //     // const generatedExercisesMerged = mergeExercises(testItem, generatedExercises);

  //     //     // Deep copy the exercises array into a new variable
  //     // const FullExercisesCopy = JSON.parse(JSON.stringify(generatedExercisesMerged));
  //     // // only keep the first 20 characters of the base64 audio data
  //     // FullExercisesCopy.forEach(exercise => {
  //     //   if (exercise.question.audio) {
  //     //     exercise.question.audio = exercise.question.audio.slice(0, 30);
  //     //   }
  //     // });
  //     // // ------------------------------------------------------------------------------------------



  //     // 2) For each generated exercise, create a DB doc and save
  //     const savedExercises = [];
     
  //     for (const ex of generatedExercises) {
  //       const newExercise = new Exercise({
  //         user_id: socket.decoded._id,
  //         username: socket.decoded.username,
  //         exercise_session_id: ex.exercise_session_id,
  //         corpus_id: ex.corpus_id,
  //         vocab_topic_id: ex.vocab_topic_id,
  //         grammar_topic_id: ex.grammar_topic_id,
  //         task: ex.task,
  //         inputModality: ex.inputModality,
  //         outputModality: ex.outputModality,
  //         question: ex.question,
  //       });

  //     //   // The newly saved doc will have its `_id`
  //       const savedDoc = await newExercise.save();

  //     //   // console.log("savedDoc", savedDoc);
  //       savedExercises.push(savedDoc);
  //     }

  //       // 3) Send the *saved* exercises (which include _id) to the frontend
  //       socket.emit("exercises", { exercises: savedExercises });
  //   } catch (error) {
  //     console.error("Error generating exercises session:", error);
  //     socket.emit("error", { message: "Error generating exercises session." });
  //   }
  // });

  socket.on("evaluateAnswer", async (data) => {
    try {
      const { exercise, userAnswer } = data;
      if (!exercise) {
        return socket.emit("evaluation", {
          exerciseId: null,
          isCorrect: false,
          feedback: "No exercise data provided.",
          userAnswer
        });
      }
      // Call our LLM-based function
      const { isCorrect, feedback } = await evaluateUserAnswer(exercise, userAnswer);

      // Emit the result back
      socket.emit("evaluation", {
        exerciseId: exercise._id,
        isCorrect,
        feedback,
        userAnswer
      });
    } catch (error) {
      console.error("Error in evaluateAnswer:", error);
      socket.emit("evaluation", {
        exerciseId: data?.exercise?._id,
        isCorrect: false,
        feedback: "LLM error, please try again or go offline check.",
        userAnswer: data?.userAnswer
      });
    }
  });

  

  socket.on("userAnswer", async (data) => {
    const { exerciseId, userAnswer } = data;
    // console.log("User answer received:", data);
    // console.log("exerciseId", exerciseId);
    try {
      // Find the corresponding exercise in the database
      const exercise = await Exercise.findById(exerciseId);
      if (!exercise) {
        // console.error("Exercise not found for ID:", exerciseId);
        return socket.emit("error", { message: "Exercise not found" });
      }
      // Update the exercise with the user's answer
      exercise.userAnswerText = userAnswer;
      exercise.lastAttemptAt = new Date();
      await exercise.save();
      // console.log("User answer saved successfully:", exercise);
    } catch (error) {
      console.error("Error saving user answer:", error);
      socket.emit("error", { message: "Failed to save user answer" });
    }
    // Add logic to validate/save user answers if needed
  });









    // Example: GET /api/grammar?studyLanguage=fr
  // 1. Grammar Topics
  socket.on("requestGrammarTopics", async (data) => {
    const { studyLanguage = "fr" } = data;
    console.log("requestGrammarTopics for:", studyLanguage);
    try {
      const grammarTopics = await databaseService.getGrammarTopics(studyLanguage);
      console.log("grammarTopics", grammarTopics);
      // Send them back to the client
      socket.emit("grammarTopics", { grammarTopics });
    } catch (error) {
      console.error("Error fetching grammar topics:", error);
      socket.emit("error", { message: "Failed to fetch grammar topics." });
    }
  });

  // 2. Vocabulary Topics
  socket.on("requestVocabularyTopics", async (data) => {
    const { studyLanguage = "fr" } = data;
    console.log("requestVocabularyTopics for:", studyLanguage);
    try {
      const vocabularyTopics = await databaseService.getVocabularyTopics(studyLanguage);
      console.log("vocabularyTopics", vocabularyTopics);
      // Send them back to the client
      socket.emit("vocabularyTopics", { vocabularyTopics });
    } catch (error) {
      console.error("Error fetching vocabulary topics:", error);
      socket.emit("error", { message: "Failed to fetch vocabulary topics." });
    }
  });

    // 2. Vocabulary Topics
    socket.on("requestCorpus", async (data) => {
      const { studyLanguage = "fr" } = data;
      console.log("requestCorpus for:", studyLanguage);
      try {
        const corups = await databaseService.getCorpus(studyLanguage);
        console.log("Corpus", corups);
        // Send them back to the client
        socket.emit("Corpus", { corups });
      } catch (error) {
        console.error("Error fetching Corpus:", error);
        socket.emit("error", { message: "Failed to fetch Corpus." });
      }
    });

    socket.on("getUserCorpusWithProgress", async (data) => {
      const userId = new ObjectId("67c18da57d302b546db8be69");
      const studyLanguage = data.studyLanguage || "fr";
      const contentType = data.contentType;
    
      try {
        const UserCorpusWithProgress = await databaseService.getUserCorpusWithProgress(userId, studyLanguage, contentType);
        
        // Add base64 audio to each item
        const exerciseBuilder = new ExerciseBuilderNew("en", studyLanguage, { user_id: userId });
        for (const item of UserCorpusWithProgress) {
          if (item.corpusData?.content?.audio_url) {

            // item.corpusData.content.audio_base64 = "dummy"; 
            item.corpusData.content.audio_base64 = await exerciseBuilder.fetchAudioAsBase64(item.corpusData.content.audio_url);
          }
          if (item.corpusData?.translations) {
            for (const langCode in item.corpusData.translations) {
              if (item.corpusData.translations[langCode].audio_url) {

                // item.corpusData.translations[langCode].audio_base64 = "dummy";
                item.corpusData.translations[langCode].audio_base64 = await exerciseBuilder.fetchAudioAsBase64(
                item.corpusData.translations[langCode].audio_url
                );
              }
            }
          }
        }
    
        // console.log("getUserCorpusWithProgress", JSON.stringify(UserCorpusWithProgress, null, 2));
        socket.emit("UserCorpusWithProgress", { UserCorpusWithProgress });
      } catch (error) {
        console.error("Error fetching UserCorpusWithProgress:", error);
        socket.emit("error", { message: "Failed to fetch UserCorpusWithProgress." });
      }
    });



    
  socket.on("requestGrammarTopicsWithCorpus", async (data) => {
    const { studyLanguage = "fr" } = data;
    const userId = new ObjectId("67c18da57d302b546db8be69"); // TODO: Replace with dynamic user ID
    try {
      const grammarTopics = await databaseService.getGrammarTopicsWithUserCorpus(userId, studyLanguage);
      socket.emit("grammarTopicsWithCorpus", { grammarTopics });
    } catch (error) {
      console.error("Error fetching grammarTopicsWithCorpus: ", error);
      socket.emit("error", { message: "Failed to fetch grammarTopicsWithCorpus." });
    }
  });

  socket.on("requestVocabularyTopicsWithCorpus", async (data) => {
    const { studyLanguage = "fr" } = data;
    const userId = new ObjectId("67c18da57d302b546db8be69"); // TODO: Replace with dynamic user ID
    try {
      const vocabularyTopics = await databaseService.getVocabularyTopicsWithUserCorpus(userId, studyLanguage);
      socket.emit("vocabularyTopicsWithCorpus", { vocabularyTopics });
    } catch (error) {
      console.error("Error fetching vocabularyTopicsWithCorpus: ", error);
      socket.emit("error", { message: "Failed to fetch vocabularyTopicsWithCorpus." });
    }
  });


    socket.on("generateCEFRItems", async (data) => {
    const { topics, studyLanguage, uiLanguage, userId, contentType = "vocabulary" } = data;
    try {
      for (const selectedTopic of topics) {
        const generated = await vocabularyGeneration(
          { selectedTopic },
          { configurable: { uiLanguage, studyLanguage, userId: new ObjectId(userId) } }
        );
        await topicUpload(
          { selectedTopic, vocabulary: generated.vocabulary },
          { configurable: { userId: new ObjectId(userId), studyLanguage, uiLanguage } },
          socket,
          contentType
        );
      }
      socket.emit("generationComplete", { message: `Generated items for CEFR level with ${topics.length} topics` });
    } catch (error) {
      console.error("Error generating CEFR items:", error);
      socket.emit("error", { message: "Failed to generate CEFR items." });
    }
  });

  socket.on("generateTopicItems", async (data) => {
    const { topics, studyLanguage, uiLanguage, userId, contentType = "vocabulary" } = data; // Added contentType with default
    try {
      for (const selectedTopic of topics) {
        const generated = await vocabularyGeneration(
          { selectedTopic },
          { configurable: { uiLanguage, studyLanguage, userId: new ObjectId(userId) } }
        );
        await topicUpload(
          { selectedTopic, vocabulary: generated.vocabulary },
          { configurable: { userId: new ObjectId(userId), studyLanguage, uiLanguage } },
          socket, // Pass socket
          contentType // Pass contentType
        );
      }
      socket.emit("generationComplete", { message: `Generated items for topic with ${topics.length} subtopics` });
    } catch (error) {
      console.error("Error generating topic items:", error);
      socket.emit("error", { message: "Failed to generate topic items." });
    }
  });

  socket.on("generateSubtopicItems", async (data) => {
    const { topic, studyLanguage, uiLanguage, userId, contentType = "vocabulary" } = data;
    try {
      const selectedTopic = topic;
      const generated = await vocabularyGeneration(
        { selectedTopic },
        { configurable: { uiLanguage, studyLanguage, userId: new ObjectId(userId) } }
      );
      await topicUpload(
        { selectedTopic, vocabulary: generated.vocabulary },
        { configurable: { userId: new ObjectId(userId), studyLanguage, uiLanguage } },
        socket,
        contentType
      );
      socket.emit("generationComplete", { message: `Generated items for subtopic ${selectedTopic.topic_name}` });
    } catch (error) {
      console.error("Error generating subtopic items:", error);
      socket.emit("error", { message: "Failed to generate subtopic items." });
    }
  });

 socket.on("updateCorpusItem", async (data) => {
    const { contentType, corpusId, updatedText, updatedTranslation } = data;
    try {
      console.log(`Updating corpus item ${corpusId} with text: ${updatedText}, translation: ${updatedTranslation}`);
      const result = await databaseService.updateCorpusItem(corpusId, updatedText, updatedTranslation);
      socket.emit("updateCorpusItemComplete", {
        corpusId: result.corpusId,
        updatedText: result.updatedText,
        updatedTranslation: result.updatedTranslation,
        contentAudioUrl: result.contentAudioUrl,
        translationAudioUrl: result.translationAudioUrl,
      });
    } catch (error) {
      console.error("Error updating corpus item:", error);
      socket.emit("error", { message: "Failed to update corpus item." });
    }
  });

  socket.on("addCorpusItem", async (data) => {
    const { contentType, topicId, studyText, translationText, studyLanguage, uiLanguage, userId } = data;
    try {
      console.log(`Adding new corpus item for topicId: ${topicId}, studyText: ${studyText}, translationText: ${translationText}`);
      const corpusItem = await databaseService.addCorpusItem({
        topicId,
        studyText,
        translationText,
        studyLanguage,
        uiLanguage,
        userId: new ObjectId(userId),
        contentType,
        contextType: "word", // Default context type; adjust as needed
      });
      socket.emit("newCorpusItemAdded", {
        topicId,
        corpusItem,
      });
    } catch (error) {
      console.error("Error adding corpus item:", error);
      socket.emit("error", { message: "Failed to add new corpus item." });
    }
  });

 
  socket.on("deleteSelectedItems", async (data) => {
      try {
        const {
            studyLanguage = "fr",
            contentType,
            uiLanguage = "de",
            userId,
            cefr_levels = [],
            topics = [],
            corpus_ids = [],
        } = data;

        console.log("deleteSelectedItems:", JSON.stringify(data, null, 2));        
          // Process corpus_ids deletions
          for (const corpusId of corpus_ids) {
              console.log(`Deleting corpus item: ${corpusId}`);
              await databaseService.deleteSelectedUserItems({
                  userId,
                  studyLanguage,
                  contentType,
                  cefr_levels: [],
                  topics: [],
                  corpus_ids: [corpusId],
              });
              console.log(`Emitting corpusItemDeleted for corpusId: ${corpusId}`);
              socket.emit("corpusItemDeleted", {
                  contentType,
                  topicId: null, // Null for direct corpus deletions
                  corpusId,
              });
          }

          // Process topics deletions
          for (const topic of topics) {
              console.log(`Fetching corpus IDs for topic: ${topic.topic_id}`);
              const topicCorpusIds = await databaseService.getCorpusIdsForTopic(userId, topic.topic_id, contentType);
              await databaseService.deleteSelectedUserItems({
                  userId,
                  studyLanguage,
                  contentType,
                  cefr_levels: [],
                  topics: [topic],
                  corpus_ids: [],
              });
              for (const corpusId of topicCorpusIds) {
                  console.log(`Emitting corpusItemDeleted for topic: ${topic.topic_id}, corpusId: ${corpusId}`);
                  socket.emit("corpusItemDeleted", {
                      contentType,
                      topicId: topic.topic_id,
                      corpusId,
                  });
              }
          }

          // Process CEFR levels deletions
          for (const cefrLevel of cefr_levels) {
              console.log(`Fetching topics for CEFR level: ${cefrLevel}`);
              const cefrTopics = await databaseService.getTopicsForCefrLevel(userId, cefrLevel, contentType);
              for (const topic of cefrTopics) {
                  console.log(`Fetching corpus IDs for topic: ${topic._id}`);
                  const topicCorpusIds = await databaseService.getCorpusIdsForTopic(userId, topic._id.toString(), contentType);
                  await databaseService.deleteSelectedUserItems({
                      userId,
                      studyLanguage,
                      contentType,
                      cefr_levels: [],
                      topics: [topic],
                      corpus_ids: [],
                  });
                  for (const corpusId of topicCorpusIds) {
                      console.log(`Emitting corpusItemDeleted for topic: ${topic._id}, corpusId: ${corpusId}`);
                      socket.emit("corpusItemDeleted", {
                          contentType,
                          topicId: topic._id.toString(),
                          corpusId,
                      });
                  }
              }
          }

          console.log("Emitting deletionComplete");
          socket.emit("deletionComplete", {
              message: `Deleted selection: ${[
                  cefr_levels.length && `${cefr_levels.length} CEFR`,
                  topics.length && `${topics.length} topics`,
                  corpus_ids.length && `${corpus_ids.length} corpus`,
              ]
                  .filter(Boolean)
                  .join(", ")}`,
          });
      } catch (error) {
          console.error("Error deleting selected items:", error);
          socket.emit("error", { message: "Failed to delete selected items." });
      }
  });


  socket.on("deleteCorpusItem", async (data) => {

    try {    
      const {
        contentType = "vocabulary",
        corpusId,
        topicId = null,            // optional - helps the client update state
        studyLanguage = "fr",
        uiLanguage = "de",         // kept for symmetry, not used here
        userId = "67c18da57d302b546db8be69", // TODO: replace with real user id
      } = data;
      console.log(`Deleting single corpus item ${corpusId} (topicId: ${topicId})`);

      // Re-use the existing bulk helper with a single-item payload
      await databaseService.deleteSelectedUserItems({
        userId,
        studyLanguage,
        contentType,
        cefr_levels: [],
        topics: [],
        corpus_ids: [corpusId],
      });

      // Notify the client so it can remove the row from the UI
      socket.emit("corpusItemDeleted", {
        contentType,
        topicId,  // null if unknown
        corpusId,
      });
    } catch (error) {
      console.error("Error deleting corpus item:", error);
      socket.emit("error", { message: "Failed to delete corpus item." });
    }
  });

  // class management
  socket.on("loadClasses", async (data) => {
    // load all classes from classes collection for the user
    try {
      const userId = socket.decoded._id;
      const { appMode } = data;
      const classes = await databaseService.loadClasses(userId, appMode);
      socket.emit("classesLoaded", { classes });
    } catch (error) {
      console.error("Error loading classes:", error);
      socket.emit("loadClassesError", { message: "Failed to load classes." });
    }
  })

  socket.on("addClass", async (data) => {
    try {
      const userId = socket.decoded._id;
      const { title, subject } = data;      
      const newClass = await databaseService.addClass(userId, title, subject);
      socket.emit("classAdded", {classData: newClass });
    } catch (error) {
      // if error is due to duplicate key error, send a different message
      if (error.code === 11000) {
        socket.emit("addClassError", { message: "Class with the same title and subject already exists" });
      } else {
        socket.emit("addClassError", { message: "Failed to add class" });
      }
    }
  })

  socket.on("joinClass", async (data) => {
    try {
      const userId = socket.decoded._id;
      const { code } = data;
      console.log("joinClass", code);      
      const joinedClass = await databaseService.joinClass(userId, code);
      socket.emit("classJoined", { classData: joinedClass });
    } catch (error) {
      // if error is due to duplicate key error, send a different message 
      socket.emit("joinClassError", { message: error.message });
    }
  })

  socket.on("getStudents", async (data) => {
    try {
      const { classId } = data;
      console.log("getStudents for classId:", classId);
      console.log("data", data);
      const students = await databaseService.getStudents(classId);
      console.log("students", students);
      socket.emit("students", students);
    } catch (error) {
      console.error("Error fetching students:", error);
      socket.emit("error", { message: "Failed to fetch students." });
    }
  })

  socket.on("removeStudentFromClass", async (data) => {
    try {
      const { classId, studentId } = data;
      const teacherId = socket.decoded._id;
      console.log("removeStudentFromClass:", { classId, studentId, teacherId });
      
      const result = await databaseService.removeStudentFromClass(classId, studentId, teacherId);
      
      // Fetch updated student list
      const students = await databaseService.getStudents(classId);
      
      socket.emit("studentRemovedFromClass", { 
        success: true, 
        classId, 
        studentId,
        students 
      });
    } catch (error) {
      console.error("Error removing student from class:", error);
      socket.emit("removeStudentFromClassError", { 
        message: error.message || "Failed to remove student from class" 
      });
    }
  })

  socket.on("addCorpusToClass", async (data) => {
    try {
      const { classId, corpusIds } = data;
      console.log("addCorpusToClass event received:", { classId, corpusIds });
      
      // Validate input
      if (!classId || !corpusIds || !Array.isArray(corpusIds)) {
        socket.emit("corpusAddToClassError", { 
          message: "Invalid classId or corpusIds provided" 
        });
        return;
      }
      
      // Add corpus items to class
      const updatedClass = await databaseService.addCorpusToClass(classId, corpusIds);
      
      // Emit success response
      socket.emit("corpusAddedToClass", {
        classId: updatedClass._id,
        corpusIds: updatedClass.corpusIds,
        message: `Successfully added ${corpusIds.length} corpus items to class`
      });
      
    } catch (error) {
      console.error("Error adding corpus to class:", error);
      socket.emit("corpusAddToClassError", { 
        message: error.message || "Failed to add corpus items to class" 
      });
    }
  })

  socket.on("loadClass", async (data) => {
    try {
      const { classId } = data;
      const classDetails = await databaseService.loadClass(classId);
      socket.emit("classLoaded", { classDetails: classDetails });
    } catch (error) {
      console.error("Error loading class:", error);
      socket.emit("error", { message: "Failed to load class." });
    }
  })

  // Lesson management socket events
  socket.on("loadLessons", async (data) => {
    try {
      const userId = socket.decoded._id;
      console.log("loadLessons for userId:", userId);
      const lessons = await databaseService.loadLessons(userId);
      socket.emit("lessonsLoaded", { lessons });
    } catch (error) {
      console.error("Error loading lessons:", error);
      socket.emit("error", { message: "Failed to load lessons." });
    }
  });

  socket.on("generateLessonPreview", async (data) => {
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
      
      socket.emit("lessonPreviewGenerated", { vocabulary: provisionalVocab });
    } catch (error) {
      console.error("Error generating lesson preview:", error);
      socket.emit("generateLessonPreviewError", { message: error.message || "Failed to generate preview" });
    }
  });

  socket.on("generateConjugations", async (data) => {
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
      
      socket.emit("conjugationsGenerated", { conjugations });
    } catch (error) {
      console.error("Error generating conjugations:", error);
      socket.emit("generateConjugationsError", { message: error.message || "Failed to generate conjugations" });
    }
  });

  socket.on("generateExampleSentences", async (data) => {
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
      
      socket.emit("exampleSentencesGenerated", { examples });
    } catch (error) {
      console.error("Error generating example sentences:", error);
      socket.emit("generateExampleSentencesError", { message: error.message || "Failed to generate example sentences" });
    }
  });

  // Lightweight version for assignment dropdowns
  socket.on("loadLessonsLight", async (data) => {
    try {
      const userId = socket.decoded._id;
      console.log("loadLessonsLight for userId:", userId);
      const lessons = await databaseService.loadLessonsLight(userId);
      socket.emit("lessonsLoadedLight", { lessons });
    } catch (error) {
      console.error("Error loading lessons:", error);
      socket.emit("error", { message: "Failed to load lessons." });
    }
  });

  socket.on("addLesson", async (data) => {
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
      
      socket.emit("lessonAdded", { lessonData: newLesson });
    } catch (error) {
      console.error("Error adding lesson:", error);
      socket.emit("addLessonError", { message: error.message || "Failed to add lesson" });
    }
  });

  socket.on("loadLesson", async (data) => {
    try {
      const { lessonId } = data;
      console.log("loadLesson:", lessonId);
      const lesson = await databaseService.loadLesson(lessonId);
      
      if (!lesson) {
        socket.emit("loadLessonError", { message: "Lesson not found" });
        return;
      }
      
      socket.emit("lessonLoaded", { lesson });
    } catch (error) {
      console.error("Error loading lesson:", error);
      socket.emit("loadLessonError", { message: "Failed to load lesson" });
    }
  });

  // Lightweight version for assignment vocabulary display
  socket.on("loadLessonVocabularyLight", async (data) => {
    try {
      const { lessonId } = data;
      console.log("loadLessonVocabularyLight:", lessonId);
      const lesson = await databaseService.loadLessonVocabularyLight(lessonId);
      
      if (!lesson) {
        socket.emit("loadLessonVocabularyLightError", { message: "Lesson not found" });
        return;
      }
      
      socket.emit("lessonVocabularyLoadedLight", { lesson });
    } catch (error) {
      console.error("Error loading lesson vocabulary:", error);
      socket.emit("loadLessonVocabularyLightError", { message: "Failed to load lesson vocabulary" });
    }
  });

  socket.on("updateLesson", async (data) => {
    try {
      const { lessonId, updates } = data;
      console.log("updateLesson:", lessonId, updates);
      
      const updatedLesson = await databaseService.updateLesson(lessonId, updates);
      
      if (!updatedLesson) {
        socket.emit("updateLessonError", { message: "Lesson not found" });
        return;
      }
      
      socket.emit("lessonUpdated", { lesson: updatedLesson });
    } catch (error) {
      console.error("Error updating lesson:", error);
      socket.emit("updateLessonError", { message: error.message || "Failed to update lesson" });
    }
  });

  socket.on("deleteLesson", async (data) => {
    try {
      const { lessonId } = data;
      console.log("deleteLesson:", lessonId);
      
      const deletedLesson = await databaseService.deleteLesson(lessonId);
      
      if (!deletedLesson) {
        socket.emit("deleteLessonError", { message: "Lesson not found" });
        return;
      }
      
      socket.emit("lessonDeleted", { lessonId });
    } catch (error) {
      console.error("Error deleting lesson:", error);
      socket.emit("deleteLessonError", { message: error.message || "Failed to delete lesson" });
    }
  });

  socket.on("addVocabularyToLesson", async (data) => {
    try {
      const { lessonId, vocabularyItems } = data;
      console.log("addVocabularyToLesson:", lessonId, vocabularyItems?.length);
      
      const updatedLesson = await databaseService.addVocabularyToLesson(lessonId, vocabularyItems);
      
      socket.emit("vocabularyAddedToLesson", { lesson: updatedLesson });
    } catch (error) {
      console.error("Error adding vocabulary to lesson:", error);
      socket.emit("addVocabularyError", { message: error.message || "Failed to add vocabulary" });
    }
  });

  socket.on("updateVocabularyItem", async (data) => {
    try {
      const { lessonId, vocabularyItemId, updates } = data;
      console.log("updateVocabularyItem:", lessonId, vocabularyItemId);
      
      const updatedLesson = await databaseService.updateVocabularyItem(lessonId, vocabularyItemId, updates);
      
      socket.emit("vocabularyItemUpdated", { lesson: updatedLesson });
    } catch (error) {
      console.error("Error updating vocabulary item:", error);
      socket.emit("updateVocabularyItemError", { message: error.message || "Failed to update vocabulary item" });
    }
  });

  socket.on("deleteVocabularyItem", async (data) => {
    try {
      const { lessonId, vocabularyItemId } = data;
      console.log("deleteVocabularyItem:", lessonId, vocabularyItemId);
      
      const updatedLesson = await databaseService.deleteVocabularyItem(lessonId, vocabularyItemId);
      
      socket.emit("vocabularyItemDeleted", { lessonId, vocabularyItemId });
    } catch (error) {
      console.error("Error deleting vocabulary item:", error);
      socket.emit("deleteVocabularyItemError", { message: error.message || "Failed to delete vocabulary item" });
    }
  });

  socket.on("assignLessonToClass", async (data) => {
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
      
      socket.emit("lessonAssigned", { assignment });
    } catch (error) {
      console.error("Error assigning lesson:", error);
      socket.emit("assignLessonError", { message: error.message || "Failed to assign lesson" });
    }
  });

  socket.on("updateAssignmentStatus", async (data) => {
    try {
      const { assignmentId, status } = data;
      const userId = socket.decoded._id;
      console.log("updateAssignmentStatus:", assignmentId, "status:", status, "userId:", userId);
      
      const result = await databaseService.updateAssignmentStatus(assignmentId, status, userId);
      
      socket.emit("assignmentStatusUpdated", { assignmentId, status, classId: result.classId });
    } catch (error) {
      console.error("Error updating assignment status:", error);
      socket.emit("updateAssignmentStatusError", { message: error.message || "Failed to update assignment status" });
    }
  });

  socket.on("deleteAssignment", async (data) => {
    try {
      const { assignmentId } = data;
      const userId = socket.decoded._id;
      console.log("deleteAssignment:", assignmentId, "userId:", userId);
      
      const result = await databaseService.deleteAssignment(assignmentId, userId);
      
      socket.emit("assignmentDeleted", { assignmentId, classId: result.classId });
    } catch (error) {
      console.error("Error deleting assignment:", error);
      socket.emit("deleteAssignmentError", { message: error.message || "Failed to delete assignment" });
    }
  });

  socket.on("loadAssignments", async (data) => {
    try {
      const { classId, appMode } = data;
      const userId = socket.decoded._id;
      console.log("loadAssignments: classId:", classId, "userId:", userId, "appMode:", appMode);
      
      const assignments = await databaseService.loadAssignments(classId);
      
      // Check if user is a teacher viewing class stats
      if (appMode === 'teacher') {
        // Load all student progress for each assignment and aggregate
        const assignmentsWithStats = await Promise.all(
          assignments.map(async (assignment) => {
            // Get all student progress documents for this assignment
            const allProgress = await StudentAssignmentProgress.find({
              assignmentId: assignment._id
            });
            
            const assignmentObj = assignment.toObject ? assignment.toObject() : assignment;
            
            const stats = allProgress.length > 0 
              ? await calculateClassAssignmentStats(allProgress, assignmentObj) 
              : null;
            
            return {
              ...assignmentObj,
              stats
            };
          })
        );
        
        socket.emit("assignmentsLoaded", { assignments: assignmentsWithStats });
      } else {
        // Student mode - show individual stats
        const assignmentsWithStats = await Promise.all(
          assignments.map(async (assignment) => {
            const progress = await StudentAssignmentProgress.findOne({
              studentId: userId,
              assignmentId: assignment._id
            });
            
            const stats = progress ? await calculateAssignmentStats(progress, userId, assignment._id.toString()) : null;
            
            const assignmentObj = assignment.toObject ? assignment.toObject() : assignment;
            
            return {
              ...assignmentObj,
              stats
            };
          })
        );
        
        socket.emit("assignmentsLoaded", { assignments: assignmentsWithStats });
      }
    } catch (error) {
      console.error("Error loading assignments:", error);
      socket.emit("loadAssignmentsError", { message: error.message || "Failed to load assignments" });
    }
  });

  // Optimized endpoint for loading assignment list (without vocabulary)
  socket.on("loadAssignmentsList", async (data) => {
    try {
      const { classId, appMode } = data;
      const userId = socket.decoded._id;
      console.log("loadAssignmentsList: classId:", classId, "userId:", userId, "appMode:", appMode);
      
      const assignments = await databaseService.loadAssignmentsList(classId);
      
      // Check if user is a teacher viewing class stats
      if (appMode === 'teacher') {
        // Load all student progress for each assignment and aggregate
        const assignmentsWithStats = await Promise.all(
          assignments.map(async (assignment) => {
            // Get all student progress documents for this assignment
            const allProgress = await StudentAssignmentProgress.find({
              assignmentId: assignment._id
            });
            
            const stats = allProgress.length > 0 
              ? await calculateClassAssignmentStats(allProgress, { ...assignment, vocabulary: [] }) 
              : null;
            
            return {
              ...assignment,
              stats
            };
          })
        );
        
        socket.emit("assignmentsListLoaded", { assignments: assignmentsWithStats });
      } else {
        // Student mode - show individual stats
        const assignmentsWithStats = await Promise.all(
          assignments.map(async (assignment) => {
            const progress = await StudentAssignmentProgress.findOne({
              studentId: userId,
              assignmentId: assignment._id
            });
            
            const stats = progress ? await calculateAssignmentStats(progress, userId, assignment._id.toString()) : null;
            
            return {
              ...assignment,
              stats
            };
          })
        );
        
        socket.emit("assignmentsListLoaded", { assignments: assignmentsWithStats });
      }
    } catch (error) {
      console.error("Error loading assignments list:", error);
      socket.emit("loadAssignmentsListError", { message: error.message || "Failed to load assignments list" });
    }
  });

  socket.on("loadAssignment", async (data) => {
    try {
      const { assignmentId, appMode } = data;
      const userId = socket.decoded._id;
      console.log("loadAssignment: assignmentId", assignmentId, "userId:", userId, "appMode:", appMode);
      
      const assignment = await databaseService.loadAssignment(assignmentId);
      if (!assignment) {
        socket.emit("loadAssignmentError", { message: "Assignment not found" });
        return;
      }
      
      // Check if user is a teacher viewing class stats
      if (appMode === 'teacher') {
        // Get all student progress for this assignment
        const allProgress = await StudentAssignmentProgress.find({
          assignmentId
        });
        
        // Add class-aggregated stats to assignment and vocabulary items
        const assignmentWithStats = {
          ...assignment,
          stats: allProgress.length > 0 
            ? await calculateClassAssignmentStats(allProgress, assignment) 
            : null,
          vocabulary: allProgress.length > 0
            ? await getVocabularyItemsWithClassStats(allProgress, assignment.vocabulary, assignment)
            : assignment.vocabulary
        };
        
        socket.emit("assignmentLoaded", { assignment: assignmentWithStats });
      } else {
        // Student mode - show individual stats
        const progress = await StudentAssignmentProgress.findOne({
          studentId: userId,
          assignmentId
        });
        
        console.log(`[loadAssignment] Found progress for student:`, progress ? 'YES' : 'NO');
        if (progress) {
          console.log(`[loadAssignment] Progress summary:`, {
            vocabularyProgressCount: progress.vocabularyProgress.length,
            totalExercisesCompleted: progress.totalExercisesCompleted,
            overallProgress: progress.overallProgress
          });
        }
        
        // Add stats to assignment and vocabulary items
        const vocabularyWithStats = progress 
          ? getVocabularyItemsWithStats(progress, assignment.vocabulary)
          : assignment.vocabulary;
        
        console.log(`[loadAssignment] Vocabulary items with stats:`, {
          totalItems: vocabularyWithStats.length,
          firstItemStats: vocabularyWithStats[0]?.stats
        });
        
        const assignmentWithStats = {
          ...assignment,
          stats: progress ? await calculateAssignmentStats(progress, userId, assignmentId) : null,
          vocabulary: vocabularyWithStats
        };
        
        socket.emit("assignmentLoaded", { assignment: assignmentWithStats });
        
        // Trigger pre-generation for reading exercise if not already done (async, non-blocking)
        console.log("[loadAssignment] Checking if reading exercise needs pre-generation");
        const { preGenerateReadingExercise } = await import('../utils/readingExercisePreGeneration.js');
        preGenerateReadingExercise(
          userId,
          assignmentId,
          socket.studyLanguage,
          socket.uiLanguage
        ).then((success) => {
          if (success) {
            console.log("[loadAssignment] Reading exercise pre-generated for future use");
          }
        }).catch((error) => {
          console.error("[loadAssignment] Error pre-generating reading exercise:", error);
        });
      }
    } catch (error) {
      console.error("Error loading assignment:", error);
      socket.emit("loadAssignmentError", { message: error.message || "Failed to load assignment" });
    }
  });

  /**
   * Load lists for user mode - lightweight list view
   */
  socket.on("loadListOfLists", async (data) => {
    try {
      const { appMode } = data;
      const userId = socket.decoded._id;
      console.log("loadListsList: userId:", userId, "appMode:", appMode);
      
      // Only allow users to load lists
      if (appMode !== 'user') {
        socket.emit("loadListsListError", { message: "Lists are only available in user mode" });
        return;
      }
      
      const lists = await databaseService.loadListOfLists(userId);
      
      // Load progress for each list and include vocabulary with stats for accurate progress circles
      const listsWithStats = await Promise.all(
        lists.map(async (list) => {
          // Get full list with vocabulary
          const fullList = await databaseService.loadList(list._id);
          
          const progress = await UserListProgress.findOne({
            userId,
            listId: list._id
          });
          
          // Add stats to vocabulary items (same as detail page)
          const vocabularyWithStats = progress 
            ? getVocabularyItemsWithStats(progress, fullList.vocabulary)
            : fullList.vocabulary;
          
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
      
      socket.emit("listsListLoaded", { lists: listsWithStats });
    } catch (error) {
      console.error("Error loading lists:", error);
      socket.emit("loadListsListError", { message: error.message || "Failed to load lists" });
    }
  });

  /**
   * Load a specific list with full details for user mode
   */
  socket.on("loadList", async (data) => {
    try {
      const { listId, appMode } = data;
      const userId = socket.decoded._id;
      console.log("loadList: listId", listId, "userId:", userId, "appMode:", appMode);
      
      // Only allow users to load lists
      if (appMode !== 'user') {
        socket.emit("loadListError", { message: "Lists are only available in user mode" });
        return;
      }
      
      const list = await databaseService.loadList(listId);
      if (!list) {
        socket.emit("loadListError", { message: "List not found" });
        return;
      }
      
      // Verify ownership
      if (list.ownerId.toString() !== userId.toString()) {
        socket.emit("loadListError", { message: "Unauthorized: You can only access your own lists" });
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
      
      socket.emit("listLoaded", { list: listWithStats });
      
      // Trigger pre-generation for reading exercise if not already done (async, non-blocking)
      console.log("[loadList] Checking if reading exercise needs pre-generation");
      const { preGenerateListReadingExercise } = await import('../utils/readingExercisePreGeneration.js');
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
      socket.emit("loadListError", { message: error.message || "Failed to load list" });
    }
  });

  /**
   * Add a new list for user mode
   */
  socket.on("addList", async (data) => {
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
      
      socket.emit("listAdded", { listData: newList });
    } catch (error) {
      console.error("Error adding list:", error);
      socket.emit("addListError", { message: error.message || "Failed to add list" });
    }
  });

  /**
   * Generate preview for list vocabulary using AI
   */
  socket.on("generateListPreview", async (data) => {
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
      
      socket.emit("listPreviewGenerated", { vocabulary });
    } catch (error) {
      console.error("Error generating list preview:", error);
      socket.emit("generateListPreviewError", { message: error.message || "Failed to generate list preview" });
    }
  });

  /**
   * Get classified vocabulary buckets for student assignment
   */
  socket.on("getClassifiedVocabulary", async (data) => {
    try {
      const { assignmentId, listId } = data;
      const userId = socket.decoded._id;
      const targetId = assignmentId || listId;
      const cacheKey = `${userId}-${targetId}`;
      
      // Check cache to prevent duplicate rapid-fire calls
      const cached = classifiedVocabCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        console.log("[getClassifiedVocabulary] Using cached result (duplicate call prevented)");
        socket.emit("classifiedVocabulary", cached.data);
        return;
      }
      
      console.log("[getClassifiedVocabulary]", { assignmentId, listId, userId });
      
      // Load assignment or list
      let vocabularyContainer;
      let progress;
      
      if (assignmentId) {
        vocabularyContainer = await databaseService.loadAssignment(assignmentId);
        if (!vocabularyContainer) {
          console.error("[getClassifiedVocabulary] Assignment not found");
          return;
        }
        progress = await StudentAssignmentProgress.findOne({ studentId: userId, assignmentId });
      } else if (listId) {
        vocabularyContainer = await databaseService.loadList(listId);
        if (!vocabularyContainer) {
          console.error("[getClassifiedVocabulary] List not found");
          return;
        }
        progress = await UserListProgress.findOne({ userId, listId });
      } else {
        console.error("[getClassifiedVocabulary] Neither assignmentId nor listId provided");
        return;
      }
      
      // Import helper function
      const { getClassifiedVocabularyForUI } = await import('../utils/assignmentProgressHelpers.js');
      
      // Get classified vocabulary (works for both assignments and lists)
      const classified = await getClassifiedVocabularyForUI(userId, targetId, vocabularyContainer, progress);
      
      console.log("[getClassifiedVocabulary] Buckets:", classified.summary);
      
      // Cache the result
      classifiedVocabCache.set(cacheKey, {
        data: classified,
        timestamp: Date.now()
      });
      
      // Clean up old cache entries after a delay
      setTimeout(() => {
        classifiedVocabCache.delete(cacheKey);
      }, CACHE_TTL);
      
      socket.emit("classifiedVocabulary", classified);
    } catch (error) {
      console.error("[getClassifiedVocabulary] Error:", error);
    }
  });

  /**
   * Start practice session for an assignment
   * Creates exercises for selected vocabulary items using the scoring system
   */
  socket.on("startPracticeSession", async (data) => {
    try {
      const { 
        assignmentId, 
        selectedVocabularyIds, 
        skillFilter,
        // SRS and exercise selection options
        useSRS = false,
        sessionSize = 20,
        varietyAlpha = 0.4,
        temperature = 0.7
      } = data;
      const studentId = socket.decoded._id;
      const username = socket.decoded.username;
      
      console.log("[startPracticeSession]", { 
        assignmentId, 
        studentId, 
        selectedCount: selectedVocabularyIds?.length,
        skillFilter: skillFilter || 'mixed',
        useSRS,
        sessionSize,
        varietyAlpha,
        temperature
      });

      // Load assignment
      const assignment = await Assignment.findById(assignmentId).lean();
      if (!assignment) {
        socket.emit("practiceSessionError", { message: "Assignment not found" });
        return;
      }

      // Filter selected vocabulary items
      const selectedVocabulary = assignment.vocabulary.filter(item =>
        selectedVocabularyIds.includes(item._id.toString())
      );

      if (selectedVocabulary.length === 0) {
        socket.emit("practiceSessionError", { message: "No vocabulary items selected" });
        return;
      }

      console.log(`[startPracticeSession] Building exercises for ${selectedVocabulary.length} items with skill filter: ${skillFilter || 'mixed'}`);

      // Load or create student progress
      let studentProgress = await StudentAssignmentProgress.findOne({
        studentId,
        assignmentId,
      });

      if (!studentProgress) {
        // Initialize progress for this student
        console.log("[startPracticeSession] Initializing new student progress");
        studentProgress = new StudentAssignmentProgress({
          studentId,
          assignmentId,
          classId: assignment.classId,
          vocabularyProgress: assignment.vocabulary.map(item => ({
            vocabularyItemId: item._id,
            status: "not_started",
          })),
        });
        studentProgress.recalculateOverallProgress();
        await studentProgress.save();
      }

      // Build exercises using the scoring system
      const exerciseBuilder = new SessionExerciseBuilder(
        assignment.studyLanguage,
        assignment.knownLanguage,
        { 
          userId: studentId,
          // Optional: could add skill weights from assignment or user preferences
          skillWeights: {},
          studentSkillPrefs: {}
        }
      );

      // Build grouped exercises based on skill filter with options
      const exercises = await exerciseBuilder.buildGroupedExercises(
        selectedVocabulary,
        studentProgress,
        skillFilter || 'mixed',
        {
          useSRS,
          sessionSize,
          varietyAlpha,
          temperature
        }
      );

      if (!exercises || exercises.length === 0) {
        socket.emit("practiceSessionError", { message: "Failed to generate exercises" });
        return;
      }

      // Create session ID
      const exercise_session_id = exercises[0]?.exercise_session_id || `session-${Date.now()}`;

      console.log(`[startPracticeSession] Generated ${exercises.length} exercises for session ${exercise_session_id}`);

      // Store exercises in database for tracking
      const exerciseDocuments = exercises.map(ex => ({
        user_id: studentId,
        username: username,
        exercise_session_id,
        task: ex.task,
        inputModality: ex.inputModality,
        outputModality: ex.outputModality,
        question: ex.question,
        corpus_id: ex.vocabularyItemId?.toString(),
        exerciseType: ex.exerciseType, // Store exercise type for analysis
      }));

      await Exercise.insertMany(exerciseDocuments);

      // Emit exercises to frontend
      socket.emit("exercises", { 
        exercises,
        sessionId: exercise_session_id,
        assignmentId: assignmentId.toString(),
        studyLanguage: assignment.studyLanguage, // Include for accurate audio transcription
      });

    } catch (error) {
      console.error("[startPracticeSession] Error:", error);
      socket.emit("practiceSessionError", { 
        message: error.message || "Failed to start practice session" 
      });
    }
  });

  /**
   * Start list practice session for user mode
   */
  socket.on("startListPracticeSession", async (data) => {
    try {
      const { 
        listId, 
        selectedVocabularyIds: userSelectedIds,
        skillFilter = 'mixed', 
        useSRS = true, 
        sessionSize = 20 
      } = data;
      const userId = socket.decoded._id;

      console.log("[startListPracticeSession]", { 
        userId, 
        listId, 
        skillFilter, 
        sessionSize,
        userSelectedCount: userSelectedIds?.length 
      });

      // Get the user list
      const List = (await import("../models/lists/List.js")).default;
      const userList = await List.findById(listId).lean();
      if (!userList) {
        socket.emit("listPracticeSessionError", { message: "List not found" });
        return;
      }

      // Verify ownership
      if (userList.ownerId.toString() !== userId.toString()) {
        socket.emit("listPracticeSessionError", { message: "Unauthorized" });
        return;
      }

      // Get or create progress
      let progress = await UserListProgress.findOne({ userId, listId });
      if (!progress) {
        progress = new UserListProgress({
          userId,
          listId,
          vocabularyProgress: userList.vocabulary.map(item => ({
            vocabularyItemId: item._id,
            attemptsCount: 0,
            correctCount: 0,
            incorrectCount: 0,
            status: 'not_started'
          }))
        });
        await progress.save();
      }

      // Get vocabulary items - already loaded in userList.vocabulary
      const vocabularyItems = userList.vocabulary;

      // Generate exercises based on user selection or SRS
      let selectedVocabularyIds;
      
      // If user provided specific selection, use that (like assignment practice)
      if (userSelectedIds && userSelectedIds.length > 0) {
        console.log(`[startListPracticeSession] Using user-selected items: ${userSelectedIds.length} items`);
        selectedVocabularyIds = userSelectedIds;
      } else if (useSRS) {
        // Use SRS to select items due for review
        console.log(`[startListPracticeSession] Using SRS-based selection`);
        const dueItems = progress.vocabularyProgress.filter(vp => {
          if (!vp.srs || !vp.srs.nextReviewAt) return true; // Not yet reviewed
          return new Date(vp.srs.nextReviewAt) <= new Date();
        }).map(vp => vp.vocabularyItemId.toString());
        
        selectedVocabularyIds = dueItems.slice(0, Math.min(sessionSize, dueItems.length));
        
        // If not enough due items, add some random ones
        if (selectedVocabularyIds.length < sessionSize) {
          const remaining = userList.vocabulary
            .map(item => item._id.toString())
            .filter(id => !selectedVocabularyIds.includes(id))
            .sort(() => Math.random() - 0.5)
            .slice(0, sessionSize - selectedVocabularyIds.length);
          selectedVocabularyIds = [...selectedVocabularyIds, ...remaining];
        }
      } else {
        // Random selection
        console.log(`[startListPracticeSession] Using random selection`);
        selectedVocabularyIds = userList.vocabulary
          .map(item => item._id.toString())
          .sort(() => Math.random() - 0.5)
          .slice(0, Math.min(sessionSize, userList.vocabulary.length));
      }

      const selectedVocabulary = vocabularyItems.filter(v => 
        selectedVocabularyIds.includes(v._id.toString())
      );

      console.log(`[startListPracticeSession] Building exercises for ${selectedVocabulary.length} items with skill filter: ${skillFilter}`);

      // Build exercises using the scoring system
      const exerciseBuilder = new SessionExerciseBuilder(
        userList.studyLanguage,
        userList.knownLanguage,
        { 
          userId,
          skillWeights: {},
          studentSkillPrefs: {}
        }
      );

      // Build grouped exercises based on skill filter
      const exercises = await exerciseBuilder.buildGroupedExercises(
        selectedVocabulary,
        progress,
        skillFilter,
        {
          useSRS,
          sessionSize
        }
      );

      if (!exercises || exercises.length === 0) {
        socket.emit("listPracticeSessionError", { message: "Failed to generate exercises" });
        return;
      }

      const exercise_session_id = exercises[0]?.exercise_session_id || new ObjectId().toString();

      // Store exercises in database for tracking
      const exerciseDocuments = exercises.map(ex => ({
        user_id: userId,
        username: socket.decoded.username,
        exercise_session_id,
        task: ex.task,
        inputModality: ex.inputModality,
        outputModality: ex.outputModality,
        question: ex.question,
        corpus_id: ex.vocabularyItemId?.toString(),
        exerciseType: ex.exerciseType,
      }));

      await Exercise.insertMany(exerciseDocuments);

      console.log(`[startListPracticeSession] Generated ${exercises.length} exercises for list ${listId}`);

      socket.emit("listExercises", {
        exercises,
        sessionId: exercise_session_id,
        listId: listId.toString(),
        studyLanguage: userList.studyLanguage
      });

    } catch (error) {
      console.error("[startListPracticeSession] Error:", error);
      socket.emit("listPracticeSessionError", { 
        message: error.message || "Failed to start list practice session" 
      });
    }
  });

  /**
   * Unified evaluation handler for both assignment and list practice
   * This replaces evaluateAssignmentAnswer with context-aware logic
   */
  socket.on("evaluateExerciseAnswer", async (data) => {
    try {
      const { 
        exerciseId, 
        exerciseSessionId,
        vocabularyItemId, 
        userAnswer, 
        correctAnswer,
        task,
        exerciseType,
        inputModality,
        outputModality,
        timeSpentSeconds,
        practiceContext, // { type: 'assignment' | 'list', assignmentId/listId, ... }
      } = data;
      const userId = socket.decoded._id;

      console.log("[evaluateExerciseAnswer]", { 
        userId, 
        practiceContext,
        vocabularyItemId,
        exerciseType,
        task 
      });

      // Determine if answer is correct
      let isCorrect = false;
      let feedback = "";

      console.log(`[evaluateExerciseAnswer] Evaluating:`, {
        outputModality,
        userAnswer,
        correctAnswer,
        task,
        exerciseType
      });

      // Check if this is a transcription error that shouldn't be evaluated
      if (!userAnswer || userAnswer.trim() === "" || userAnswer.includes("Error:") || userAnswer.includes("Transcription failed")) {
        console.log(`[evaluateExerciseAnswer] Skipping evaluation - transcription error or empty answer`);
        socket.emit("evaluationError", { 
          message: "Transcription failed. Please try recording again.",
          transcriptionFailed: true
        });
        return;
      }

      if (outputModality === "flashcard") {
        // For flashcard self-rating, the user tells us if they knew it
        isCorrect = userAnswer === "FLASHCARD_KNEW";
        feedback = isCorrect ? "Great! You knew it!" : "Keep practicing!";
        console.log(`[evaluateExerciseAnswer] Flashcard self-rating:`, { isCorrect, userAnswer });
      } else if (outputModality === "audio" || 
                 exerciseType === "translate_write" || 
                 exerciseType === "transcribe") {
        // For audio answers and writing exercises, use LLM evaluation
        try {
          const evaluation = await evaluateUserAnswer(
            { question: { solution: correctAnswer } },
            userAnswer,
            { configurable: { uiLanguage: socket.uiLanguage } }
          );
          isCorrect = evaluation.isCorrect;
          feedback = evaluation.feedback || "";
          console.log(`[evaluateExerciseAnswer] LLM evaluation result:`, { 
            exerciseType, 
            outputModality, 
            isCorrect, 
            feedback 
          });
        } catch (error) {
          console.error("[evaluateExerciseAnswer] Error evaluating with LLM:", error);
          isCorrect = false;
          feedback = "Error evaluating answer";
        }
      } else {
        // For other text/choice answers, simple string comparison
        const normalizedAnswer = userAnswer?.trim().toLowerCase().replace(/[?!,.;-]/g, "");
        const normalizedCorrect = correctAnswer?.trim().toLowerCase().replace(/[?!,.;-]/g, "");
        isCorrect = normalizedAnswer === normalizedCorrect;
        console.log(`[evaluateExerciseAnswer] String comparison:`, {
          normalizedAnswer,
          normalizedCorrect,
          isCorrect
        });
      }

      // Update progress based on practice context type
      let progressResult = null;
      
      if (practiceContext.type === 'assignment') {
        // Assignment practice: update StudentAssignmentProgress
        const { assignmentId } = practiceContext;
        const studentProgress = await StudentAssignmentProgress.findOne({
          studentId: userId,
          assignmentId,
        });

        if (studentProgress) {
          const progressExerciseType = exerciseType || task;
          
          console.log(`[evaluateExerciseAnswer] Updating assignment progress with isCorrect=${isCorrect}, exerciseType=${progressExerciseType}`);
          
          studentProgress.updateVocabularyProgress(
            vocabularyItemId, 
            isCorrect, 
            progressExerciseType
          );
          
          await studentProgress.updateSRSState(
            vocabularyItemId,
            isCorrect,
            progressExerciseType,
            {
              usedHint: data.usedHint
            }
          );
          
          studentProgress.totalExercisesCompleted += 1;
          studentProgress.incrementVocabGames(1);
          if (timeSpentSeconds) {
            studentProgress.totalTimeSpentMinutes += timeSpentSeconds / 60;
          }
          studentProgress.recalculateOverallProgress();
          
          await studentProgress.save();
          
          // Invalidate cache
          const cacheKey = `${userId}-${assignmentId}`;
          if (classifiedVocabCache.has(cacheKey)) {
            classifiedVocabCache.delete(cacheKey);
            console.log(`[evaluateExerciseAnswer] Invalidated classification cache for ${cacheKey}`);
          }
          
          const updatedVocabProgress = studentProgress.vocabularyProgress.find(
            vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
          );
          
          progressResult = {
            overallProgress: studentProgress.overallProgress,
            vocabularyProgress: updatedVocabProgress,
          };
          
          console.log(`[evaluateExerciseAnswer] Updated assignment vocab progress:`, {
            vocabularyItemId,
            attemptsCount: updatedVocabProgress?.attemptsCount,
            correctCount: updatedVocabProgress?.correctCount,
            status: updatedVocabProgress?.status,
          });
        } else {
          console.warn(`[evaluateExerciseAnswer] No student progress found for student ${userId}, assignment ${assignmentId}`);
        }
      } else if (practiceContext.type === 'list') {
        // List practice: update UserListProgress
        const { listId } = practiceContext;
        const userProgress = await UserListProgress.findOne({
          userId,
          listId,
        });

        if (userProgress) {
          const progressExerciseType = exerciseType || task;
          
          console.log(`[evaluateExerciseAnswer] Updating list progress with isCorrect=${isCorrect}, exerciseType=${progressExerciseType}`);
          
          userProgress.updateVocabularyProgress(
            vocabularyItemId, 
            isCorrect, 
            progressExerciseType
          );
          
          await userProgress.updateSRSState(
            vocabularyItemId,
            isCorrect,
            progressExerciseType,
            {
              usedHint: data.usedHint
            }
          );
          
          userProgress.totalExercisesCompleted += 1;
          userProgress.incrementVocabGames(1);
          if (timeSpentSeconds) {
            userProgress.totalTimeSpentMinutes += timeSpentSeconds / 60;
          }
          userProgress.recalculateOverallProgress();
          userProgress.lastPracticeAt = new Date();
          
          await userProgress.save();
          
          const updatedVocabProgress = userProgress.vocabularyProgress.find(
            vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
          );
          
          progressResult = {
            overallProgress: userProgress.overallProgress,
            vocabularyProgress: updatedVocabProgress,
          };
          
          console.log(`[evaluateExerciseAnswer] Updated list vocab progress:`, {
            vocabularyItemId,
            attemptsCount: updatedVocabProgress?.attemptsCount,
            correctCount: updatedVocabProgress?.correctCount,
            status: updatedVocabProgress?.status,
          });
        } else {
          console.warn(`[evaluateExerciseAnswer] No user progress found for user ${userId}, list ${listId}`);
        }
      }

      // Store exercise result
      const exerciseResult = new ExerciseResult({
        studentId: userId,
        assignmentId: practiceContext.type === 'assignment' ? practiceContext.assignmentId : undefined,
        listId: practiceContext.type === 'list' ? practiceContext.listId : undefined,
        vocabularyItemId,
        exerciseSessionId,
        exerciseId,
        task,
        exerciseType: exerciseType || task,
        inputModality,
        outputModality,
        questionText: correctAnswer,
        correctAnswer,
        userAnswer,
        isCorrect,
        timeSpentSeconds,
        feedback,
      });
      await exerciseResult.save();
      
      console.log(`[evaluateExerciseAnswer] Saved ExerciseResult:`, {
        _id: exerciseResult._id,
        isCorrect: exerciseResult.isCorrect,
        practiceType: practiceContext.type
      });

      // Update the exercise document
      if (exerciseId) {
        await Exercise.findByIdAndUpdate(exerciseId, {
          correct: isCorrect,
          userAnswerText: userAnswer,
          lastAttemptAt: new Date(),
        });
      }

      // Emit evaluation result
      socket.emit("evaluation", {
        exerciseId,
        isCorrect,
        feedback,
        progress: progressResult,
      });

    } catch (error) {
      console.error("[evaluateExerciseAnswer] Error:", error);
      socket.emit("evaluationError", { 
        message: error.message || "Failed to evaluate answer" 
      });
    }
  });

  /**
   * LEGACY: Evaluate student answer during practice
   * @deprecated Use evaluateExerciseAnswer instead for context-aware evaluation
   */
  socket.on("evaluateAssignmentAnswer", async (data) => {
    try {
      const { 
        exerciseId, 
        exerciseSessionId,
        assignmentId, 
        vocabularyItemId, 
        userAnswer, 
        correctAnswer,
        task,
        exerciseType,
        inputModality,
        outputModality,
        timeSpentSeconds,
      } = data;
      const studentId = socket.decoded._id;

      console.log("[evaluateAssignmentAnswer]", { 
        studentId, 
        assignmentId, 
        vocabularyItemId,
        exerciseType,
        task 
      });

      // Determine if answer is correct
      let isCorrect = false;
      let feedback = "";

      console.log(`[evaluateAssignmentAnswer] Evaluating:`, {
        outputModality,
        userAnswer,
        correctAnswer,
        task,
        exerciseType
      });

      // Check if this is a transcription error that shouldn't be evaluated
      if (!userAnswer || userAnswer.trim() === "" || userAnswer.includes("Error:") || userAnswer.includes("Transcription failed")) {
        console.log(`[evaluateAssignmentAnswer] Skipping evaluation - transcription error or empty answer`);
        socket.emit("evaluationError", { 
          message: "Transcription failed. Please try recording again.",
          transcriptionFailed: true
        });
        return;
      }

      if (outputModality === "flashcard") {
        // For flashcard self-rating, the user tells us if they knew it
        isCorrect = userAnswer === "FLASHCARD_KNEW";
        feedback = isCorrect ? "Great! You knew it!" : "Keep practicing!";
        console.log(`[evaluateAssignmentAnswer] Flashcard self-rating:`, { isCorrect, userAnswer });
      } else if (outputModality === "audio" || 
                 exerciseType === "translate_write" || 
                 exerciseType === "transcribe") {
        // For audio answers and writing exercises, use LLM evaluation
        try {
          const evaluation = await evaluateUserAnswer(
            { question: { solution: correctAnswer } },
            userAnswer,
            { configurable: { uiLanguage: socket.uiLanguage } }
          );
          isCorrect = evaluation.isCorrect;
          feedback = evaluation.feedback || "";
          console.log(`[evaluateAssignmentAnswer] LLM evaluation result:`, { 
            exerciseType, 
            outputModality, 
            isCorrect, 
            feedback 
          });
        } catch (error) {
          console.error("[evaluateAssignmentAnswer] Error evaluating with LLM:", error);
          isCorrect = false;
          feedback = "Error evaluating answer";
        }
      } else {
        // For other text/choice answers, simple string comparison
        const normalizedAnswer = userAnswer?.trim().toLowerCase().replace(/[?!,.;-]/g, "");
        const normalizedCorrect = correctAnswer?.trim().toLowerCase().replace(/[?!,.;-]/g, "");
        isCorrect = normalizedAnswer === normalizedCorrect;
        console.log(`[evaluateAssignmentAnswer] String comparison:`, {
          normalizedAnswer,
          normalizedCorrect,
          isCorrect
        });
      }

      // Update student progress with exerciseType
      const studentProgress = await StudentAssignmentProgress.findOne({
        studentId,
        assignmentId,
      });

      if (studentProgress) {
        // Use exerciseType if provided, otherwise fall back to task
        const progressExerciseType = exerciseType || task;
        
        console.log(`[evaluateAssignmentAnswer] Updating progress with isCorrect=${isCorrect}, exerciseType=${progressExerciseType}`);
        
        // Update vocabulary progress (existing logic)
        studentProgress.updateVocabularyProgress(
          vocabularyItemId, 
          isCorrect, 
          progressExerciseType
        );
        
        // Update SRS state (NEW: spaced repetition)
        await studentProgress.updateSRSState(
          vocabularyItemId,
          isCorrect,
          progressExerciseType,
          {
            usedHint: data.usedHint
          }
        );
        
        studentProgress.totalExercisesCompleted += 1;
        
        // Increment vocab rank by 1 for each completed exercise
        studentProgress.incrementVocabGames(1);
        if (timeSpentSeconds) {
          studentProgress.totalTimeSpentMinutes += timeSpentSeconds / 60;
        }
        studentProgress.recalculateOverallProgress();
        
        console.log(`[evaluateAssignmentAnswer] Saving studentProgress...`);
        await studentProgress.save();
        console.log(`[evaluateAssignmentAnswer] StudentProgress saved successfully`);
        
        // Verify the save by re-fetching from database
        const verifyProgress = await StudentAssignmentProgress.findOne({
          studentId,
          assignmentId
        });
        const verifyVocabProgress = verifyProgress.vocabularyProgress.find(
          vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
        );
        console.log(`[evaluateAssignmentAnswer] VERIFICATION after save:`, {
          vocabularyItemId,
          attemptsCount: verifyVocabProgress?.attemptsCount,
          correctCount: verifyVocabProgress?.correctCount,
          status: verifyVocabProgress?.status,
          srsRepetitions: verifyVocabProgress?.srs?.repetitions
        });
        
        // Invalidate the classified vocabulary cache for this student/assignment
        const cacheKey = `${studentId}-${assignmentId}`;
        if (classifiedVocabCache.has(cacheKey)) {
          classifiedVocabCache.delete(cacheKey);
          console.log(`[evaluateAssignmentAnswer] Invalidated classification cache for ${cacheKey}`);
        }
        
        // Log the updated vocab progress
        const updatedVocabProgress = studentProgress.vocabularyProgress.find(
          vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
        );
        console.log(`[evaluateAssignmentAnswer] Updated vocab progress:`, {
          vocabularyItemId,
          attemptsCount: updatedVocabProgress?.attemptsCount,
          correctCount: updatedVocabProgress?.correctCount,
          incorrectCount: updatedVocabProgress?.incorrectCount,
          status: updatedVocabProgress?.status,
          srsState: {
            repetitions: updatedVocabProgress?.srs?.repetitions,
            nextReviewAt: updatedVocabProgress?.srs?.nextReviewAt,
            easeFactor: updatedVocabProgress?.srs?.easeFactor,
            lastResultQuality: updatedVocabProgress?.srs?.lastResultQuality
          }
        });
      } else {
        console.warn(`[evaluateAssignmentAnswer] No student progress found for student ${studentId}, assignment ${assignmentId}`);
      }

      // Store exercise result
      const exerciseResult = new ExerciseResult({
        studentId,
        assignmentId,
        vocabularyItemId,
        exerciseSessionId,
        exerciseId,
        task,
        exerciseType: exerciseType || task,
        inputModality,
        outputModality,
        questionText: correctAnswer,
        correctAnswer,
        userAnswer,
        isCorrect,
        timeSpentSeconds,
        feedback,
      });
      await exerciseResult.save();
      
      console.log(`[evaluateAssignmentAnswer] Saved ExerciseResult:`, {
        _id: exerciseResult._id,
        isCorrect: exerciseResult.isCorrect,
        userAnswer: exerciseResult.userAnswer,
        correctAnswer: exerciseResult.correctAnswer
      });

      // Update the exercise document
      if (exerciseId) {
        await Exercise.findByIdAndUpdate(exerciseId, {
          correct: isCorrect,
          userAnswerText: userAnswer,
          lastAttemptAt: new Date(),
        });
      }

      // Emit evaluation result
      socket.emit("evaluation", {
        exerciseId,
        isCorrect,
        feedback,
        progress: studentProgress ? {
          overallProgress: studentProgress.overallProgress,
          vocabularyProgress: studentProgress.vocabularyProgress.find(
            vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
          ),
        } : null,
      });

    } catch (error) {
      console.error("[evaluateAssignmentAnswer] Error:", error);
      socket.emit("evaluationError", { 
        message: error.message || "Failed to evaluate answer" 
      });
    }
  });

  //   user_corpus example items:
 
 
//  [
//  ...
  
//   {
//     _id: new ObjectId('67c3042aff3ef9382dde7f7c'),
//     user_id: new ObjectId('67c18da57d302b546db8be69'),
//     corpus_id: new ObjectId('67c3042aff3ef9382dde7f6e'),
//     study_language: 'fr',
//     grammar_topics: [ [Object] ],
//     status: 'active',
//     vocabulary_topics: [],
//     createdAt: 2025-03-01T12:57:14.285Z,
//     updatedAt: 2025-03-01T12:57:14.285Z,
//     __v: 0
//   },
//   {
//     _id: new ObjectId('67c3042aff3ef9382dde7f7f'),
//     user_id: new ObjectId('67c18da57d302b546db8be69'),
//     corpus_id: new ObjectId('67c3042aff3ef9382dde7f72'),
//     study_language: 'fr',
//     grammar_topics: [ [Object] ],
//     status: 'active',
//     vocabulary_topics: [],
//     createdAt: 2025-03-01T12:57:14.298Z,
//     updatedAt: 2025-03-01T12:57:14.298Z,
//     __v: 0
//   }
// ]



// corpus_example items:
// [
// ...
// ...
//   {
//     _id: new ObjectId('67c3042aff3ef9382dde7f6e'),
//     study_language: 'fr',
//     content: {
//       content_id: new ObjectId('67c30429ff3ef9382dde7f5f'),
//       text: 'je',
//       audio_url: 'https://storagelingolabs.blob.core.windows.net/audio/je-1740833833304-fr.wav',
//       image_url: null,
//       _id: new ObjectId('67c3042aff3ef9382dde7f6f')
//     },
//     translations: { de: [Object] },
//     grammar_topics: [],
//     vocabulary_topics: [],
//     createdAt: 2025-03-01T12:57:14.222Z,
//     updatedAt: 2025-03-01T12:57:14.222Z,
//     __v: 0
//   },
//   {
//     _id: new ObjectId('67c3042aff3ef9382dde7f72'),
//     study_language: 'fr',
//     content: {
//       content_id: new ObjectId('67c30429ff3ef9382dde7f5b'),
//       text: 'je mange',
//       audio_url: 'https://storagelingolabs.blob.core.windows.net/audio/je_mange-1740833833286-fr.wav',
//       image_url: null,
//       _id: new ObjectId('67c3042aff3ef9382dde7f73')
//     },
//     translations: { de: [Object] },
//     grammar_topics: [],
//     vocabulary_topics: [],
//     createdAt: 2025-03-01T12:57:14.228Z,
//     updatedAt: 2025-03-01T12:57:14.228Z,
//     __v: 0
//   }
// ]

  

  // A request to get the user's vocabulary items 
  socket.on
    
  /**
   * Update vocabulary session thresholds when user continues after completion
   */
  socket.on("updateVocabSessionThresholds", (data) => {
    if (socket.vocabSession) {
      const { minTurns, minVocabUsed } = data;
      console.log("[VocabSession] Updating thresholds:", {
        oldMinTurns: socket.vocabSession.minTurns,
        newMinTurns: minTurns,
        oldMinVocabUsed: socket.vocabSession.minVocabUsed,
        newMinVocabUsed: minVocabUsed,
      });
      socket.vocabSession.minTurns = minTurns;
      socket.vocabSession.minVocabUsed = minVocabUsed;
      socket.vocabSession.hasEmittedEligible = false; // Reset flag so modal can show again
    }
  });

  /**
   * End vocabulary practice session
   */
  socket.on("endVocabSession", () => {
    if (socket.vocabSession) {
      console.log("[VocabSession] Session ended by user:", socket.vocabSession.sessionId);
      socket.vocabSession = null;
    }
  });

  /**
   * Finish vocabulary practice session and save results
   */
  socket.on("finishVocabSession", async (data) => {
    try {
      const { practiceContext } = data;
      
      if (!socket.vocabSession) {
        console.log("[VocabSession] No active session to finish");
        return;
      }

      console.log("[VocabSession] Finishing session:", {
        sessionId: socket.vocabSession.sessionId,
        practiceContext: socket.vocabSession.practiceContext,
        turnCount: socket.vocabSession.turnCount,
        usedVocabCount: socket.vocabSession.usedVocabIds.size,
      });

      // Emit completion event with summary
      socket.emit("vocabSessionComplete", {
        summary: {
          sessionId: socket.vocabSession.sessionId,
          turnCount: socket.vocabSession.turnCount,
          usedVocabCount: socket.vocabSession.usedVocabIds.size,
          totalVocabCount: socket.vocabSession.vocabularyItems.length,
          duration: Date.now() - socket.vocabSession.startedAt,
        },
      });

      // Clear session
      socket.vocabSession = null;
    } catch (error) {
      console.error("[VocabSession] Error finishing session:", error);
      socket.emit("vocabSessionError", {
        message: "Failed to finish vocabulary session",
      });
    }
  });

  /**
   * Evaluate vocabulary usage after each message exchange
   * This is called from textMessage handler after bot responds
   */
  async function evaluateAndTrackVocabUsage(studentMessage, botMessage, socket) {
    if (!socket.vocabSession) return;

    try {
      console.log("[VocabEval] Starting evaluation for turn", socket.vocabSession.turnCount + 1);
      
      // Increment turn counter immediately
      socket.vocabSession.turnCount++;
      const currentTurnCount = socket.vocabSession.turnCount;

      // Emit immediate turn count update to frontend
      socket.emit("vocabUsed", {
        vocabularyItemId: null,
        skill: "speaking",
        turnCount: currentTurnCount,
        usedVocabIds: Array.from(socket.vocabSession.usedVocabIds),
        evaluation: null, // Will be updated when LLM completes
      });

      // Run vocabulary evaluation in the background (non-blocking)
      evaluateVocabularyUsage(
        socket.vocabSession.vocabularyItems,
        studentMessage,
        botMessage,
        socket.studyLanguage,
        socket.uiLanguage
      ).then(async (evaluation) => {
        try {
          console.log("[VocabEval] Background evaluation results:", evaluation);

          // Track correct usages
          for (const vocabId of evaluation.studentUsedCorrect) {
            const vocabItem = socket.vocabSession.vocabularyItems.find(
              (item) => item._id.toString() === vocabId
            );
            if (vocabItem) {
              socket.vocabSession.usedVocabIds.add(vocabId);
              
              // Save usage log
              const logData = {
                studentId: socket.vocabSession.studentId,
                vocabularyItemId: vocabId,
                sessionType: "vocabChat",
                usageType: "studentUsedCorrect",
                skill: "speaking",
                messageText: studentMessage,
                vocabTextMatched: vocabItem.studyLanguageText,
                turnNumber: currentTurnCount,
                sessionId: socket.vocabSession.sessionId,
              };
              
              // Add context-specific field
              const { practiceContext } = socket.vocabSession;
              if (practiceContext.type === 'assignment') {
                logData.assignmentId = practiceContext.assignmentId;
              } else if (practiceContext.type === 'list') {
                logData.listId = practiceContext.listId;
              }
              
              await VocabularyUsageLog.create(logData);
            }
          }

          // Track incorrect usages
          for (const vocabId of evaluation.studentUsedIncorrect) {
            const vocabItem = socket.vocabSession.vocabularyItems.find(
              (item) => item._id.toString() === vocabId
            );
            if (vocabItem) {
              // Still count as "used" for progress tracking
              socket.vocabSession.usedVocabIds.add(vocabId);
              
              // Save usage log
              const logData = {
                studentId: socket.vocabSession.studentId,
                vocabularyItemId: vocabId,
                sessionType: "vocabChat",
                usageType: "studentUsedIncorrect",
                skill: "speaking",
                messageText: studentMessage,
                vocabTextMatched: vocabItem.studyLanguageText,
                turnNumber: currentTurnCount,
                sessionId: socket.vocabSession.sessionId,
              };
              
              // Add context-specific field
              const { practiceContext } = socket.vocabSession;
              if (practiceContext.type === 'assignment') {
                logData.assignmentId = practiceContext.assignmentId;
              } else if (practiceContext.type === 'list') {
                logData.listId = practiceContext.listId;
              }
              
              await VocabularyUsageLog.create(logData);
            }
          }

          // Track bot exposures
          for (const vocabId of evaluation.botExposed) {
            const vocabItem = socket.vocabSession.vocabularyItems.find(
              (item) => item._id.toString() === vocabId
            );
            if (vocabItem) {
              // Save exposure log
              const logData = {
                studentId: socket.vocabSession.studentId,
                vocabularyItemId: vocabId,
                sessionType: "vocabChat",
                usageType: "botExposed",
                skill: "speaking",
                messageText: botMessage,
                vocabTextMatched: vocabItem.studyLanguageText,
                turnNumber: currentTurnCount,
                sessionId: socket.vocabSession.sessionId,
              };
              
              // Add context-specific field
              const { practiceContext } = socket.vocabSession;
              if (practiceContext.type === 'assignment') {
                logData.assignmentId = practiceContext.assignmentId;
              } else if (practiceContext.type === 'list') {
                logData.listId = practiceContext.listId;
              }
              
              await VocabularyUsageLog.create(logData);
            }
          }

          // Update StudentAssignmentProgress with vocab usage (only for assignments)
          if (socket.vocabSession.practiceContext.type === 'assignment') {
            await updateAssignmentProgressFromVocabChat(
              socket.vocabSession.studentId,
              socket.vocabSession.practiceContext.assignmentId,
              evaluation,
              currentTurnCount
            );
          }

          // Emit progress update to frontend with evaluation results
          socket.emit("vocabUsed", {
            vocabularyItemId: null, // deprecated, use usedVocabIds
            skill: "speaking",
            turnCount: currentTurnCount,
            usedVocabIds: Array.from(socket.vocabSession.usedVocabIds),
            evaluation: {
              correct: evaluation.studentUsedCorrect.length,
              incorrect: evaluation.studentUsedIncorrect.length,
              exposed: evaluation.botExposed.length,
            },
          });

          // Check if session requirements are met
          const usedVocabCount = socket.vocabSession.usedVocabIds.size;
          const meetsRequirements =
            socket.vocabSession.turnCount >= socket.vocabSession.minTurns &&
            usedVocabCount >= socket.vocabSession.minVocabUsed;

          // Only emit eligibility event once when requirements are first met
          if (meetsRequirements && !socket.vocabSession.hasEmittedEligible) {
            console.log("[VocabSession] Requirements met, session eligible for completion");
            socket.vocabSession.hasEmittedEligible = true;
            socket.emit("vocabSessionEligible", {
              turnCount: socket.vocabSession.turnCount,
              usedVocabCount: usedVocabCount,
              totalVocabCount: socket.vocabSession.vocabularyItems.length,
            });
          }
        } catch (error) {
          console.error("[VocabEval] Error in background evaluation handler:", error);
        }
      }).catch((error) => {
        console.error("[VocabEval] Error in vocabulary evaluation:", error);
      });

    } catch (error) {
      console.error("[VocabEval] Error starting vocabulary evaluation:", error);
    }
  }

  /**
   * Update StudentAssignmentProgress based on vocabulary usage in chat
   */
  async function updateAssignmentProgressFromVocabChat(
    studentId,
    assignmentId,
    evaluation,
    turnCount
  ) {
    try {
      console.log("[ProgressUpdate] Updating assignment progress for vocab chat");

      // Find or create progress document
      let progress = await StudentAssignmentProgress.findOne({
        studentId,
        assignmentId,
      });

      if (!progress) {
        console.log("[ProgressUpdate] Creating new progress document");
        // Get assignment to initialize progress
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
          console.error("[ProgressUpdate] Assignment not found:", assignmentId);
          return;
        }

        progress = new StudentAssignmentProgress({
          studentId,
          assignmentId,
          classId: assignment.classId,
          vocabularyProgress: assignment.vocabulary.map((item) => ({
            vocabularyItemId: item._id,
            status: "not_started",
            attemptsCount: 0,
            correctCount: 0,
            incorrectCount: 0,
          })),
          overallProgress: {
            totalItems: assignment.vocabulary.length,
            masteredItems: 0,
            inProgressItems: 0,
            notStartedItems: assignment.vocabulary.length,
          },
        });
      }

      // Update each correctly used vocabulary item
      for (const vocabId of evaluation.studentUsedCorrect) {
        const vocabProgress = progress.vocabularyProgress.find(
          (vp) => vp.vocabularyItemId.toString() === vocabId
        );

        if (vocabProgress) {
          vocabProgress.attemptsCount += 1;
          vocabProgress.correctCount += 1;
          vocabProgress.lastAttemptAt = new Date();

          // Update status based on performance
          if (vocabProgress.status === "not_started") {
            vocabProgress.status = "in_progress";
          }

          // Track performance by exercise type (speaking)
          if (!vocabProgress.exerciseTypePerformance) {
            vocabProgress.exerciseTypePerformance = new Map();
          }
          const speakingPerf = vocabProgress.exerciseTypePerformance.get("speaking") || {
            attempts: 0,
            correct: 0,
            lastAttempt: new Date(),
          };
          speakingPerf.attempts += 1;
          speakingPerf.correct += 1;
          speakingPerf.lastAttempt = new Date();
          vocabProgress.exerciseTypePerformance.set("speaking", speakingPerf);

          console.log(`[ProgressUpdate] Updated vocab ${vocabId}: correct usage`);
        }
      }

      // Update each incorrectly used vocabulary item
      for (const vocabId of evaluation.studentUsedIncorrect) {
        const vocabProgress = progress.vocabularyProgress.find(
          (vp) => vp.vocabularyItemId.toString() === vocabId
        );

        if (vocabProgress) {
          vocabProgress.attemptsCount += 1;
          vocabProgress.incorrectCount += 1;
          vocabProgress.lastAttemptAt = new Date();

          if (vocabProgress.status === "not_started") {
            vocabProgress.status = "in_progress";
          }

          // Track performance by exercise type (speaking)
          if (!vocabProgress.exerciseTypePerformance) {
            vocabProgress.exerciseTypePerformance = new Map();
          }
          const speakingPerf = vocabProgress.exerciseTypePerformance.get("speaking") || {
            attempts: 0,
            correct: 0,
            lastAttempt: new Date(),
          };
          speakingPerf.attempts += 1;
          speakingPerf.lastAttempt = new Date();
          vocabProgress.exerciseTypePerformance.set("speaking", speakingPerf);

          console.log(`[ProgressUpdate] Updated vocab ${vocabId}: incorrect usage`);
        }
      }

      // Update overall progress
      progress.lastPracticeAt = new Date();
      if (!progress.startedAt) {
        progress.startedAt = new Date();
      }

      // Recalculate overall progress
      progress.recalculateOverallProgress();

      await progress.save();
      console.log("[ProgressUpdate] Progress saved successfully");
      
      // Invalidate the classified vocabulary cache for this student/assignment
      const cacheKey = `${studentId}-${assignmentId}`;
      if (classifiedVocabCache.has(cacheKey)) {
        classifiedVocabCache.delete(cacheKey);
        console.log(`[ProgressUpdate] Invalidated classification cache for ${cacheKey}`);
      }

    } catch (error) {
      console.error("[ProgressUpdate] Error updating assignment progress:", error);
    }
  }

  // ============================================
  // READING EXERCISE SOCKET HANDLERS
  // ============================================

  /**
   * Start a new reading exercise session
   */
  socket.on("startReadingExercise", async (data) => {
    try {
      const { vocabularyItems, practiceContext } = data;
      
      console.log("[ReadingExercise] Starting reading exercise", {
        practiceContext,
        vocabCount: vocabularyItems.length,
        studentId: socket.decoded._id,
      });

      // Route based on practice context type
      if (practiceContext.type === 'assignment') {
        const { assignmentId } = practiceContext;

        // Get or create progress document
        const progress = await ReadingExerciseProgress.getOrCreate(
          socket.decoded._id,
          assignmentId
        );

      let readingText, questions, difficultyLevel, vocabIds;

      // Check if we have valid pre-generated content
      if (progress.hasValidPreGenerated()) {
        console.log("[ReadingExercise] Using pre-generated content");
        
        // Consume pre-generated content
        const preGenerated = progress.consumePreGenerated();
        readingText = preGenerated.readingText;
        questions = preGenerated.questions;
        difficultyLevel = preGenerated.difficultyLevel;
        vocabIds = preGenerated.vocabularyUsedIds;
        
        // Double-check that questions exist (safety check)
        if (!questions || questions.length === 0) {
          console.warn("[ReadingExercise] Pre-generated content missing questions, regenerating");
          questions = null; // Force question generation in the else block
        } else {
          console.log("[ReadingExercise] Pre-generated content loaded instantly", {
            textLength: readingText.split(/\s+/).length,
            questionsCount: questions.length,
            difficultyLevel,
          });
        }
      }
      
      if (!questions) {
        console.log("[ReadingExercise] Generating content", {
          reason: !readingText ? 'No pre-generated content' : 'Pre-generated missing questions'
        });
        
        // If we don't have reading text yet, we need to set difficulty and generate it
        if (!readingText) {
          difficultyLevel = progress.currentDifficultyLevel;

          // Generate reading text
          socket.botService.uiLanguage = socket.uiLanguage;
          socket.botService.studyLanguage = socket.studyLanguage;
          
          readingText = await socket.botService.generateReadingText(
            vocabularyItems,
            difficultyLevel
          );
          
          vocabIds = vocabularyItems.map(item => item._id || item.vocabularyItemId);
        }

        // Generate comprehension questions
        const numQuestions = Math.min(3 + Math.floor(difficultyLevel / 2), 5); // 3-5 questions based on difficulty

        const questionsPrompt = `You are helping a language student practice reading comprehension.

Reading Text:
"""
${readingText}
"""

Generate exactly ${numQuestions} comprehension questions about this text IN ${socket.studyLanguage.toUpperCase()}. Each question should:
1. Test understanding of the text
2. Be answerable based on the text content
3. Target different parts of the text
4. Be appropriate for difficulty level ${difficultyLevel} (1=beginner, 5=advanced)
5. BE WRITTEN ENTIRELY IN ${socket.studyLanguage.toUpperCase()}

Return ONLY valid JSON in this exact format:
[
  {
    "id": "q1",
    "question": "What is...",
    "relatedSectionIndex": 0
  }
]`;

        const questionsResponse = await socket.botService.chatModel.invoke([
          { role: "system", content: `You are a language learning assistant. Always respond with valid JSON only. Generate all questions in ${socket.studyLanguage}.` },
          { role: "user", content: questionsPrompt }
        ]);

        try {
          const content = questionsResponse.content.trim();
          const jsonMatch = content.match(/\[[\s\S]*\]/);
          questions = JSON.parse(jsonMatch ? jsonMatch[0] : content);
        } catch (parseError) {
          console.error("[ReadingExercise] Failed to parse questions, using fallback:", parseError);
          questions = [
            { id: "q1", question: "What is the main idea of this text?", relatedSectionIndex: 0 },
            { id: "q2", question: "Can you describe what happened in the text?", relatedSectionIndex: 0 },
            { id: "q3", question: "What did you learn from reading this?", relatedSectionIndex: 0 }
          ];
        }
      }

      // Start new attempt
      const attemptId = progress.startAttempt(readingText, difficultyLevel, vocabIds);
      await progress.save();

      // Store attempt info in socket for later use
      socket.readingAttempt = {
        attemptId,
        practiceContext,
        startTime: Date.now(),
      };
      socket.readingQuestions = questions;
      socket.readingText = readingText;

      console.log("[ReadingExercise] Reading exercise ready", {
        attemptId,
        textLength: readingText.split(/\s+/).length,
        difficultyLevel,
        questionsCount: questions.length,
      });

      socket.emit("readingTextGenerated", {
        attemptId,
        readingText,
        difficultyLevel,
        vocabularyCount: vocabularyItems.length,
        questions, // Include pre-generated questions
      });
      
      } else if (practiceContext.type === 'list') {
        const { listId } = practiceContext;
        const userId = socket.decoded._id;

        // Get or create reading progress document for lists
        const progress = await ListReadingProgress.getOrCreate(userId, listId);

        let readingText, questions, difficultyLevel, vocabIds;

        // Check if we have valid pre-generated content
        if (progress.hasValidPreGenerated()) {
          console.log("[ReadingExercise] Using pre-generated content for list");
          
          // Consume pre-generated content
          const preGenerated = progress.consumePreGenerated();
          readingText = preGenerated.readingText;
          questions = preGenerated.questions;
          difficultyLevel = preGenerated.difficultyLevel;
          vocabIds = preGenerated.vocabularyUsedIds;
          
          // Double-check that questions exist
          if (!questions || questions.length === 0) {
            console.warn("[ReadingExercise] Pre-generated content missing questions, regenerating");
            questions = null; // Force question generation below
          } else {
            console.log("[ReadingExercise] Pre-generated list content loaded instantly", {
              textLength: readingText.split(/\s+/).length,
              questionsCount: questions.length,
              difficultyLevel,
            });
          }
        }
        
        if (!questions) {
          console.log("[ReadingExercise] Generating content for list practice");
          
          // If we don't have reading text yet, generate it
          if (!readingText) {
            difficultyLevel = progress.currentDifficultyLevel;

            // Generate reading text
            socket.botService.uiLanguage = socket.uiLanguage;
            socket.botService.studyLanguage = socket.studyLanguage;
            
            readingText = await socket.botService.generateReadingText(
              vocabularyItems,
              difficultyLevel
            );
            
            vocabIds = vocabularyItems.map(item => item._id || item.vocabularyItemId);
          }

          // Generate comprehension questions
          const numQuestions = Math.min(3 + Math.floor(difficultyLevel / 2), 5); // 3-5 based on difficulty

          const questionsPrompt = `You are helping a language student practice reading comprehension.

Reading Text:
"""
${readingText}
"""

Generate exactly ${numQuestions} comprehension questions about this text IN ${socket.studyLanguage.toUpperCase()}. Each question should:
1. Test understanding of the text
2. Be answerable based on the text content
3. Target different parts of the text
4. Be appropriate for difficulty level ${difficultyLevel} (1=beginner, 5=advanced)
5. BE WRITTEN ENTIRELY IN ${socket.studyLanguage.toUpperCase()}

Return ONLY valid JSON in this exact format:
[
  {
    "id": "q1",
    "question": "What is...",
    "relatedSectionIndex": 0
  }
]`;

          const questionsResponse = await socket.botService.chatModel.invoke([
            { role: "system", content: `You are a language learning assistant. Always respond with valid JSON only. Generate all questions in ${socket.studyLanguage}.` },
            { role: "user", content: questionsPrompt }
          ]);

          try {
            const content = questionsResponse.content.trim();
            const jsonMatch = content.match(/\[[\s\S]*\]/);
            questions = JSON.parse(jsonMatch ? jsonMatch[0] : content);
          } catch (parseError) {
            console.error("[ReadingExercise] Failed to parse questions, using fallback:", parseError);
            questions = [
              { id: "q1", question: "What is the main idea of this text?", relatedSectionIndex: 0 },
              { id: "q2", question: "Can you describe what happened in the text?", relatedSectionIndex: 0 },
              { id: "q3", question: "What did you learn from reading this?", relatedSectionIndex: 0 },
              { id: "q4", question: "How would you summarize this text?", relatedSectionIndex: 0 }
            ];
          }
        }

        // Start new attempt
        const attemptId = progress.startAttempt(readingText, difficultyLevel, vocabIds);
        await progress.save();

        // Store attempt info in socket for later use
        socket.readingAttempt = {
          attemptId,
          practiceContext,
          startTime: Date.now(),
          textLength: readingText.split(/\s+/).length,
        };
        socket.readingQuestions = questions;
        socket.readingText = readingText;

        console.log("[ReadingExercise] List reading exercise ready", {
          attemptId,
          textLength: readingText.split(/\s+/).length,
          difficultyLevel,
          questionsCount: questions.length,
        });

        socket.emit("readingTextGenerated", {
          attemptId,
          readingText,
          difficultyLevel,
          vocabularyCount: vocabularyItems.length,
          questions,
        });
      } else {
        throw new Error(`Unknown practice context type: ${practiceContext.type}`);
      }

    } catch (error) {
      console.error("[ReadingExercise] Error starting reading exercise:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to generate reading text",
      });
    }
  });

  /**
   * Handle word explanation request during reading
   */
  socket.on("explainWordInReading", async (data) => {
    try {
      const { word, sentence, attemptId } = data;
      
      console.log("[ReadingExercise] Explaining word", { word, attemptId });

      // Track interaction
      if (socket.readingAttempt && attemptId === socket.readingAttempt.attemptId) {
        const { practiceContext } = socket.readingAttempt;
        
        // Track for both assignments and lists
        if (practiceContext.type === 'assignment') {
          const progress = await ReadingExerciseProgress.findOne({
            studentId: socket.decoded._id,
            assignmentId: practiceContext.assignmentId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'wordExplained');
            await progress.save();
          }
        } else if (practiceContext.type === 'list') {
          const progress = await ListReadingProgress.findOne({
            userId: socket.decoded._id,
            listId: practiceContext.listId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'wordExplained');
            await progress.save();
          }
        }
      }

      // Use existing explainWord functionality
      socket.botService.uiLanguage = socket.uiLanguage;
      socket.botService.studyLanguage = socket.studyLanguage;
      const explanation = await socket.botService.explainWord(sentence, word);

      socket.emit("wordExplainedInReading", {
        word,
        explanation,
      });

    } catch (error) {
      console.error("[ReadingExercise] Error explaining word:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to explain word",
      });
    }
  });

  /**
   * Handle sentence translation request during reading
   */
  socket.on("translateSentenceInReading", async (data) => {
    try {
      const { sentence, attemptId } = data;
      
      console.log("[ReadingExercise] Translating sentence", { attemptId });

      // Track interaction
      if (socket.readingAttempt && attemptId === socket.readingAttempt.attemptId) {
        const { practiceContext } = socket.readingAttempt;
        
        // Track for both assignments and lists
        if (practiceContext.type === 'assignment') {
          const progress = await ReadingExerciseProgress.findOne({
            studentId: socket.decoded._id,
            assignmentId: practiceContext.assignmentId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'sentenceTranslated');
            await progress.save();
          }
        } else if (practiceContext.type === 'list') {
          const progress = await ListReadingProgress.findOne({
            userId: socket.decoded._id,
            listId: practiceContext.listId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'sentenceTranslated');
            await progress.save();
          }
        }
      }

      // Translate sentence
      const translationService = new TranslationService();
      const translation = await translationService.translate(
        sentence,
        socket.uiLanguage
      );

      socket.emit("sentenceTranslatedInReading", {
        sentence,
        translation,
      });

    } catch (error) {
      console.error("[ReadingExercise] Error translating sentence:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to translate sentence",
      });
    }
  });

  /**
   * Handle sentence pronunciation request during reading
   */
  socket.on("pronounceSentenceInReading", async (data) => {
    try {
      const { sentence, attemptId } = data;
      
      console.log("[ReadingExercise] Pronouncing sentence", { attemptId });

      // Track interaction
      if (socket.readingAttempt && attemptId === socket.readingAttempt.attemptId) {
        const { practiceContext } = socket.readingAttempt;
        
        // Track for both assignments and lists
        if (practiceContext.type === 'assignment') {
          const progress = await ReadingExerciseProgress.findOne({
            studentId: socket.decoded._id,
            assignmentId: practiceContext.assignmentId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'audioRequested');
            await progress.save();
          }
        } else if (practiceContext.type === 'list') {
          const progress = await ListReadingProgress.findOne({
            userId: socket.decoded._id,
            listId: practiceContext.listId,
          });

          if (progress) {
            progress.trackInteraction(attemptId, 'audioRequested');
            await progress.save();
          }
        }
      }

      // Generate audio
      const speechService = new SpeechService(socket.studyLanguage);
      const arrayBuffer = await speechService.synthesizeSpeech(sentence);
      const audioBuffer = Buffer.from(arrayBuffer);
      const base64 = audioBuffer.toString("base64");

      socket.emit("sentencePronouncedInReading", {
        sentence,
        blobUrl: `data:audio/wav;base64,${base64}`,
        arrayBuffer: base64,
      });

    } catch (error) {
      console.error("[ReadingExercise] Error pronouncing sentence:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to pronounce sentence",
      });
    }
  });

  /**
   * Start comprehension chat after reading
   */
  socket.on("startReadingComprehension", async (data) => {
    try {
      const { attemptId, readingText, difficultyLevel } = data;
      
      console.log("[ReadingComprehension] Starting comprehension chat", {
        attemptId,
        difficultyLevel,
        textLength: readingText?.length,
      });

      if (!attemptId || !readingText) {
        console.error("[ReadingComprehension] Missing required data");
        socket.emit("readingExerciseError", {
          message: "Missing attempt or reading text data",
        });
        return;
      }

      // Initialize comprehension chat
      if (!socket.botService) {
        socket.botService = new BotService();
      }
      socket.botService.uiLanguage = socket.uiLanguage;
      socket.botService.studyLanguage = socket.studyLanguage;
      
      const firstQuestion = await socket.botService.initReadingComprehensionChat(
        readingText,
        difficultyLevel
      );

      // Generate audio for first question
      const speechService = new SpeechService(socket.studyLanguage);
      const arrayBuffer = await speechService.synthesizeSpeech(firstQuestion);
      const audioBuffer = Buffer.from(arrayBuffer);
      const base64 = audioBuffer.toString("base64");

      socket.emit("readingComprehensionMessage", {
        messageId: `comprehension-${Date.now()}`,
        sender: "bot",
        text: firstQuestion,
        blobUrl: `data:audio/wav;base64,${base64}`,
        arrayBuffer: base64,
        questionsAsked: 1,
        isComplete: false,
      });

      console.log("[ReadingComprehension] First question sent");

    } catch (error) {
      console.error("[ReadingComprehension] Error starting comprehension:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to start comprehension check",
      });
    }
  });

  /**
   * Handle comprehension chat messages
   */
  socket.on("readingComprehensionAnswer", async (data) => {
    try {
      const { answer, attemptId } = data;
      
      console.log("[ReadingComprehension] Processing answer", { 
        attemptId,
        answerLength: answer?.length 
      });

      if (!socket.botService || !answer) {
        console.error("[ReadingComprehension] Missing botService or answer");
        socket.emit("readingExerciseError", {
          message: "Session error - please try again",
        });
        return;
      }

      const result = await socket.botService.continueReadingComprehension(
        answer,
        socket
      );

      // If comprehension is complete, save results
      if (result.isComplete && socket.readingAttempt && attemptId) {
        const timeSpent = Math.floor((Date.now() - socket.readingAttempt.startTime) / 1000);
        
        const progress = await ReadingExerciseProgress.findOne({
          studentId: socket.decoded._id,
          assignmentId: socket.readingAttempt.assignmentId,
        });

        if (progress) {
          progress.completeAttempt(
            attemptId,
            result.score,
            socket.botService.comprehensionQuestionsAsked,
            timeSpent
          );
          await progress.save();

          console.log("[ReadingComprehension] Attempt completed", {
            score: result.score,
            timeSpent,
            newDifficulty: progress.currentDifficultyLevel,
          });

          socket.emit("readingExerciseCompleted", {
            score: result.score,
            timeSpent,
            newDifficultyLevel: progress.currentDifficultyLevel,
            questionsAsked: socket.botService.comprehensionQuestionsAsked,
            correctAnswers: socket.botService.comprehensionCorrectAnswers,
          });
        }

        // Clear attempt data
        socket.readingAttempt = null;
      }

    } catch (error) {
      console.error("[ReadingComprehension] Error processing answer:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to process answer",
      });
    }
  });

  /**
   * Handle audio message during comprehension chat
   */
  socket.on("readingComprehensionAudioAnswer", async (data) => {
    try {
      const { audioData, attemptId, fileExtension } = data;
      const extension = fileExtension || '.m4a';
      
      console.log("[ReadingComprehension] Processing audio answer", { attemptId });

      // Transcribe audio
      const transcript = await transcriptionService.transcribe(
        audioData,
        extension,
        socket.studyLanguage
      );

      console.log("[ReadingComprehension] Transcribed:", transcript);

      // Process the transcribed answer
      const result = await socket.botService.continueReadingComprehension(
        transcript,
        socket
      );

      // If comprehension is complete, save results
      if (result.isComplete && socket.readingAttempt) {
        const timeSpent = Math.floor((Date.now() - socket.readingAttempt.startTime) / 1000);
        
        const progress = await ReadingExerciseProgress.findOne({
          studentId: socket.decoded._id,
          assignmentId: socket.readingAttempt.assignmentId,
        });

        if (progress) {
          progress.completeAttempt(
            attemptId,
            result.score,
            socket.botService.comprehensionQuestionsAsked,
            timeSpent
          );
          await progress.save();

          console.log("[ReadingComprehension] Attempt completed via audio", {
            score: result.score,
            timeSpent,
          });

          socket.emit("readingExerciseCompleted", {
            score: result.score,
            timeSpent,
            newDifficultyLevel: progress.currentDifficultyLevel,
            questionsAsked: socket.botService.comprehensionQuestionsAsked,
            correctAnswers: socket.botService.comprehensionCorrectAnswers,
          });
        }

        // Clear attempt data
        socket.readingAttempt = null;
      }

    } catch (error) {
      console.error("[ReadingComprehension] Error processing audio answer:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to process audio answer",
      });
    }
  });

  // DEPRECATED: Questions are now generated together with reading text in startReadingExercise
  // Keeping this handler for backwards compatibility, but it should not be called
  socket.on("generateReadingQuestions", async (data) => {
    console.warn("[ReadingQuestions] DEPRECATED: generateReadingQuestions called. Questions should be pre-generated.");
    try {
      const { attemptId, readingText, difficultyLevel } = data;

      // If questions were already generated, just return them
      if (socket.readingQuestions && socket.readingQuestions.length > 0) {
        console.log("[ReadingQuestions] Returning pre-generated questions");
        socket.emit("readingQuestionsGenerated", { questions: socket.readingQuestions });
        return;
      }

      // Otherwise generate them (fallback)
      console.log("[ReadingQuestions] Generating questions as fallback", { attemptId, difficultyLevel });

      if (!attemptId || !readingText) {
        socket.emit("readingExerciseError", {
          message: "Missing required data for generating questions",
        });
        return;
      }

      // Generate questions based on text
      const numQuestions = Math.min(3 + Math.floor(difficultyLevel / 2), 5); // 3-5 questions based on difficulty

      // Use GPT to generate questions
      const prompt = `You are helping a language student practice reading comprehension.

Reading Text:
"""
${readingText}
"""

Generate exactly ${numQuestions} comprehension questions about this text IN ${socket.studyLanguage.toUpperCase()}. Each question should:
1. Test understanding of the text
2. Be answerable based on the text content
3. Target different parts of the text
4. Be appropriate for difficulty level ${difficultyLevel} (1=beginner, 5=advanced)
5. BE WRITTEN ENTIRELY IN ${socket.studyLanguage.toUpperCase()}

Return ONLY valid JSON in this exact format:
[
  {
    "id": "q1",
    "question": "What is..."
  }
]`;

      const response = await socket.botService.chatModel.invoke([
        { role: "system", content: `You are a language learning assistant. Always respond with valid JSON only. Generate all questions in ${socket.studyLanguage}.` },
        { role: "user", content: prompt }
      ]);

      let questions;
      try {
        const content = response.content.trim();
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        questions = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch (parseError) {
        console.error("[ReadingQuestions] Failed to parse AI response:", parseError);
        // Fallback: generate simple questions
        questions = [
          { id: "q1", question: "What is the main idea of this text?" },
          { id: "q2", question: "Can you describe what happened in the text?" },
          { id: "q3", question: "What did you learn from reading this?" }
        ];
      }

      // Store questions in socket session
      socket.readingQuestions = questions;
      socket.readingAttemptId = attemptId;
      socket.readingText = readingText; // Store for answer evaluation

      console.log("[ReadingQuestions] Generated questions", { count: questions.length });
      socket.emit("readingQuestionsGenerated", { questions });

    } catch (error) {
      console.error("[ReadingQuestions] Error generating questions:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to generate questions",
      });
    }
  });

  // Evaluate answer to a reading question
  socket.on("evaluateReadingAnswer", async (data) => {
    try {
      const { attemptId, questionId, answer, questionText } = data;
      console.log("[ReadingAnswer] Evaluating answer", { attemptId, questionId });

      if (!attemptId || !questionId || !answer) {
        socket.emit("readingExerciseError", {
          message: "Missing required data for evaluating answer",
        });
        return;
      }

      // Get the reading text from socket session
      const readingText = socket.readingText;
      if (!readingText) {
        console.error("[ReadingAnswer] No reading text found in session");
        socket.emit("readingExerciseError", {
          message: "Reading text not found. Please restart the exercise.",
        });
        return;
      }

      // Use GPT to evaluate the answer
      const prompt = `You are evaluating a language student's answer to a reading comprehension question.

Reading Text:
"""
${readingText}
"""

Question: ${questionText}
Student's Answer: ${answer}

Evaluate if the answer demonstrates CORRECT understanding of the question. 

IMPORTANT RULES:
- Mark as CORRECT (true) ONLY if the answer shows accurate understanding and provides correct information
- Mark as INCORRECT (false) if the answer is wrong, irrelevant, nonsensical, or shows misunderstanding
- Do NOT give credit just for trying or writing something
- A vague or off-topic answer should be marked incorrect
- An answer that contradicts the text should be marked incorrect

Provide:
1. Whether the answer is correct (true/false) - BE STRICT
2. Brief feedback (1-2 sentences) including the corret answer (if user didn't know it) IN ${socket.studyLanguage.toUpperCase()}

Return ONLY valid JSON in this exact format:
{
  "isCorrect": true,
  "evaluation": "Good answer! You understood..."
}`;      const response = await socket.botService.chatModel.invoke([
        { role: "system", content: `You are a language learning assistant evaluating reading comprehension. Always respond with valid JSON only. Provide all feedback in ${socket.studyLanguage}. Be strict in your evaluation - only mark answers as correct if they show actual understanding and provide accurate information.` },
        { role: "user", content: prompt }
      ]);

      let evaluation;
      try {
        const content = response.content.trim();
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        evaluation = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch (parseError) {
        console.error("[ReadingAnswer] Failed to parse AI response:", parseError);
        // Fallback: mark as incorrect with generic feedback since we can't evaluate
        evaluation = {
          isCorrect: false,
          evaluation: "Unable to evaluate your answer. Please try again."
        };
      }

      // Track the answer
      if (!socket.readingAnswers) {
        socket.readingAnswers = [];
      }
      socket.readingAnswers.push({
        questionId,
        answer,
        isCorrect: evaluation.isCorrect
      });

      console.log("[ReadingAnswer] Answer evaluated", { isCorrect: evaluation.isCorrect });
      socket.emit("readingAnswerEvaluated", {
        isCorrect: evaluation.isCorrect,
        evaluation: evaluation.evaluation
      });

    } catch (error) {
      console.error("[ReadingAnswer] Error evaluating answer:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to evaluate answer",
      });
    }
  });

  // Complete reading exercise (updated handler)
  socket.on("completeReadingExercise", async (data) => {
    try {
      const { attemptId, timeSpent, score, totalQuestions, correctAnswers } = data;
      console.log("[ReadingExercise] Completing exercise", { attemptId, score });

      if (!attemptId) {
        socket.emit("readingExerciseError", {
          message: "Missing attempt ID",
        });
        return;
      }

      // Get practice context from socket
      const practiceContext = socket.readingAttempt?.practiceContext;
      if (!practiceContext) {
        socket.emit("readingExerciseError", {
          message: "Practice context not found",
        });
        return;
      }

      // Route based on practice context type
      if (practiceContext.type === 'assignment') {
        // Find progress document that contains this attemptId
        const progress = await ReadingExerciseProgress.findOne({ 
          "attempts.attemptId": attemptId 
        });
        
        if (!progress) {
          socket.emit("readingExerciseError", {
            message: "Reading attempt not found",
          });
          return;
        }

        // Get the attempt to retrieve textLength
        const attempt = progress.attempts.find(a => a.attemptId === attemptId);
        const wordsRead = attempt?.textLength || 0;

        // Complete the attempt (parameters: attemptId, score, questionCount, timeSpent)
        progress.completeAttempt(attemptId, score, totalQuestions, timeSpent);
        await progress.save();

        // Update StudentAssignmentProgress with reading words for rank tracking
        const studentProgress = await StudentAssignmentProgress.findOne({
          studentId: progress.studentId,
          assignmentId: progress.assignmentId
        });

        if (studentProgress && wordsRead > 0) {
          studentProgress.addReadingWords(wordsRead);
          await studentProgress.save();
          console.log("[ReadingExercise] Updated reading words for rank tracking:", {
            wordsRead,
            totalReadingWords: studentProgress.rankMetrics?.readingWordsRead
          });
        }

        console.log("[ReadingExercise] Exercise completed", {
          score,
          wordsRead,
          newDifficultyLevel: progress.currentDifficultyLevel
        });

        socket.emit("readingExerciseCompleted", {
          score,
          timeSpent,
          newDifficultyLevel: progress.currentDifficultyLevel,
          correctAnswers,
          totalQuestions
        });

        // Trigger pre-generation for next exercise (async, non-blocking)
        console.log("[ReadingExercise] Triggering pre-generation for next exercise");
        const { preGenerateReadingExercise } = await import('../utils/readingExercisePreGeneration.js');
        preGenerateReadingExercise(
          progress.studentId,
          progress.assignmentId,
          socket.studyLanguage,
          socket.uiLanguage
        ).then((success) => {
          if (success) {
            console.log("[ReadingExercise] Next exercise pre-generated successfully");
          } else {
            console.warn("[ReadingExercise] Failed to pre-generate next exercise");
          }
        }).catch((error) => {
          console.error("[ReadingExercise] Error pre-generating next exercise:", error);
        });
      } else if (practiceContext.type === 'list') {
        const { listId } = practiceContext;
        const userId = socket.decoded._id;

        // Find reading progress document that contains this attemptId
        const readingProgress = await ListReadingProgress.findOne({ 
          "attempts.attemptId": attemptId 
        });
        
        if (!readingProgress) {
          console.warn("[ReadingExercise] ListReadingProgress not found for attemptId, creating simple completion");
        } else {
          // Get the attempt to retrieve textLength
          const attempt = readingProgress.attempts.find(a => a.attemptId === attemptId);
          const wordsRead = attempt?.textLength || 0;

          // Complete the attempt (parameters: attemptId, score, questionCount, timeSpent)
          readingProgress.completeAttempt(attemptId, score, totalQuestions, timeSpent);
          await readingProgress.save();

          console.log("[ReadingExercise] List reading progress updated", {
            score,
            wordsRead,
            newDifficultyLevel: readingProgress.currentDifficultyLevel
          });

          // Update UserListProgress with reading metrics
          const userProgress = await UserListProgress.findOne({
            userId,
            listId
          });

          if (userProgress && wordsRead > 0) {
            // Update reading words for rank tracking
            if (!userProgress.rankMetrics) {
              userProgress.rankMetrics = {};
            }
            userProgress.rankMetrics.readingWordsRead = 
              (userProgress.rankMetrics.readingWordsRead || 0) + wordsRead;
            
            // Update practice stats
            userProgress.totalExercisesCompleted = 
              (userProgress.totalExercisesCompleted || 0) + 1;
            userProgress.totalTimeSpentMinutes = 
              (userProgress.totalTimeSpentMinutes || 0) + Math.round(timeSpent / 60);
            userProgress.lastPracticeAt = new Date();

            await userProgress.save();
            
            console.log("[ReadingExercise] Updated list reading metrics:", {
              wordsRead,
              totalReadingWords: userProgress.rankMetrics.readingWordsRead,
              totalExercises: userProgress.totalExercisesCompleted
            });
          }

          // Send completion with updated difficulty level
          socket.emit("readingExerciseCompleted", {
            score,
            timeSpent,
            newDifficultyLevel: readingProgress.currentDifficultyLevel,
            correctAnswers,
            totalQuestions
          });

          // Trigger pre-generation for next exercise (async, non-blocking)
          console.log("[ReadingExercise] Triggering pre-generation for next list exercise");
          const { preGenerateListReadingExercise } = await import('../utils/readingExercisePreGeneration.js');
          preGenerateListReadingExercise(
            userId,
            listId,
            socket.studyLanguage,
            socket.uiLanguage
          ).then((success) => {
            if (success) {
              console.log("[ReadingExercise] Next list exercise pre-generated successfully");
            } else {
              console.warn("[ReadingExercise] Failed to pre-generate next list exercise");
            }
          }).catch((error) => {
            console.error("[ReadingExercise] Error pre-generating next list exercise:", error);
          });
        }

        if (!readingProgress) {
          // Fallback if reading progress not found - still update UserListProgress
          const userProgress = await UserListProgress.findOne({
            userId,
            listId
          });

          if (userProgress) {
            const wordsRead = socket.readingAttempt?.textLength || 0;
            
            if (wordsRead > 0) {
              if (!userProgress.rankMetrics) {
                userProgress.rankMetrics = {};
              }
              userProgress.rankMetrics.readingWordsRead = 
                (userProgress.rankMetrics.readingWordsRead || 0) + wordsRead;
              
              userProgress.totalExercisesCompleted = 
                (userProgress.totalExercisesCompleted || 0) + 1;
              userProgress.totalTimeSpentMinutes = 
                (userProgress.totalTimeSpentMinutes || 0) + Math.round(timeSpent / 60);
              userProgress.lastPracticeAt = new Date();

              await userProgress.save();
            }
          }

          socket.emit("readingExerciseCompleted", {
            score,
            timeSpent,
            correctAnswers,
            totalQuestions
          });
        }
      }

      // Clear session data
      socket.readingQuestions = null;
      socket.readingAnswers = null;
      socket.readingAttemptId = null;
      socket.readingAttempt = null;
      socket.readingText = null;

    } catch (error) {
      console.error("[ReadingExercise] Error completing exercise:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to complete exercise",
      });
    }
  });

  /**
   * Manually pre-generate reading exercise
   * Useful for preparing exercises in advance
   */
  socket.on("preGenerateReadingExercise", async (data) => {
    try {
      const { assignmentId } = data;
      const studentId = socket.decoded._id;

      console.log("[ReadingExercise] Manual pre-generation requested", {
        assignmentId,
        studentId
      });

      const { preGenerateReadingExercise } = await import('../utils/readingExercisePreGeneration.js');

      const success = await preGenerateReadingExercise(
        studentId,
        assignmentId,
        socket.studyLanguage,
        socket.uiLanguage
      );

      socket.emit("readingExercisePreGenerationComplete", {
        success,
        message: success 
          ? "Reading exercise pre-generated successfully" 
          : "Failed to pre-generate reading exercise"
      });

    } catch (error) {
      console.error("[ReadingExercise] Error in manual pre-generation:", error);
      socket.emit("readingExerciseError", {
        message: "Failed to pre-generate reading exercise",
      });
    }
  });

  /**
   * Get rank information for a specific assignment
   */
  socket.on("getRankInfo", async (data) => {
    try {
      console.log("[getRankInfo] 📥 Request received:", {
        data,
        hasDecoded: !!socket.decoded,
        decodedId: socket.decoded?._id,
        socketId: socket.id
      });
      
      const { assignmentId, listId } = data;
      
      // Check if user is authenticated
      if (!socket.decoded || !socket.decoded._id) {
        console.error("[getRankInfo] ❌ User not authenticated - socket.decoded:", socket.decoded);
        socket.emit("rankInfoError", {
          message: "User not authenticated"
        });
        return;
      }
      
      const userId = socket.decoded._id;

      console.log("[getRankInfo] ✅ Authenticated user:", { assignmentId, listId, userId });

      let progress = null;
      
      // Check if it's a list or assignment
      if (listId) {
        // User list progress
        progress = await UserListProgress.findOne({
          userId,
          listId,
        });
      } else if (assignmentId) {
        // Student assignment progress
        progress = await StudentAssignmentProgress.findOne({
          studentId: userId,
          assignmentId,
        });
      }

      if (!progress) {
        // Return default rank info if no progress exists
        const { getAllRankInfo } = await import('../utils/rankSystem.js');
        const rankInfo = getAllRankInfo({
          vocabGamesPlayed: 0,
          readingWordsRead: 0,
          speakingWordsProduced: 0
        });
        
        console.log("[getRankInfo] No progress found, sending default rank info");
        socket.emit("rankInfo", { rankInfo });
        return;
      }

      // Get rank info from progress (both models have getRankInfo method)
      const rankInfo = await progress.getRankInfo();
      
      console.log("[getRankInfo] Sending rank info:", {
        rankInfo,
        rankMetrics: progress.rankMetrics,
        progressType: listId ? 'list' : 'assignment'
      });
      
      socket.emit("rankInfo", { rankInfo });

    } catch (error) {
      console.error("[getRankInfo] Error:", error);
      console.error("[getRankInfo] Error stack:", error.stack);
      socket.emit("rankInfoError", {
        message: "Failed to retrieve rank information"
      });
    }
  });

  /**
   * Get overall rank information across all assignments
   */
  socket.on("getOverallRankInfo", async () => {
    try {
      const studentId = socket.decoded._id;

      console.log("[getOverallRankInfo]", { studentId });

      const allProgress = await StudentAssignmentProgress.find({ studentId });

      // Aggregate metrics across all assignments
      const aggregatedMetrics = allProgress.reduce((acc, progress) => {
        if (progress.rankMetrics) {
          acc.vocabGamesPlayed += progress.rankMetrics.vocabGamesPlayed || 0;
          acc.readingWordsRead += progress.rankMetrics.readingWordsRead || 0;
          acc.speakingWordsProduced += progress.rankMetrics.speakingWordsProduced || 0;
        }
        return acc;
      }, {
        vocabGamesPlayed: 0,
        readingWordsRead: 0,
        speakingWordsProduced: 0
      });

      const { getAllRankInfo } = await import('../utils/rankSystem.js');
      const rankInfo = getAllRankInfo(aggregatedMetrics);

      socket.emit("overallRankInfo", {
        metrics: aggregatedMetrics,
        rankInfo,
        assignmentCount: allProgress.length
      });

    } catch (error) {
      console.error("[getOverallRankInfo] Error:", error);
      socket.emit("rankInfoError", {
        message: "Failed to retrieve overall rank information"
      });
    }
  });

  /**
   * Get rank leaderboard for an assignment
   */
  socket.on("getRankLeaderboard", async (data) => {
    try {
      const { assignmentId, competency = 'vocabulary', limit = 10 } = data;

      console.log("[getRankLeaderboard]", { assignmentId, competency, limit });

      const metricField = {
        vocabulary: 'rankMetrics.vocabGamesPlayed',
        reading: 'rankMetrics.readingWordsRead',
        speaking: 'rankMetrics.speakingWordsProduced'
      }[competency];

      if (!metricField) {
        socket.emit("rankLeaderboardError", {
          message: `Invalid competency: ${competency}`
        });
        return;
      }

      const leaderboard = await StudentAssignmentProgress.find({ assignmentId })
        .sort({ [metricField]: -1 })
        .limit(limit)
        .populate('studentId', 'username firstName lastName')
        .lean();

      const { getAllRankInfo } = await import('../utils/rankSystem.js');
      const leaderboardWithRanks = leaderboard.map(progress => ({
        student: progress.studentId,
        metrics: progress.rankMetrics,
        rankInfo: getAllRankInfo(progress.rankMetrics || {
          vocabGamesPlayed: 0,
          readingWordsRead: 0,
          speakingWordsProduced: 0
        })
      }));

      socket.emit("rankLeaderboard", {
        competency,
        leaderboard: leaderboardWithRanks
      });

    } catch (error) {
      console.error("[getRankLeaderboard] Error:", error);
      socket.emit("rankLeaderboardError", {
        message: "Failed to retrieve leaderboard"
      });
    }
  });




};
export default chatSocketHandler;
