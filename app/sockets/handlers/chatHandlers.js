import { CHAT_EVENTS } from "../events/chatEvents.js";
import BotService from "../../services/botService.js";
import TranslationService from "../../services/translationService.js";
import { Message } from "../../models/messageModel.js";

const handleStartChatSession = (socket, io) => async (data) => {
  console.log("[startChatSession] Starting new chat session:", data);
  const {
    vocabMode,
    practiceContext,
    selectedVocabularyIds,
    minTurns,
    minVocabUsed,
    studyLanguage,
  } = data;

  // If studyLanguage is provided in the request, update socket immediately
  if (studyLanguage && studyLanguage !== socket.studyLanguage) {
    console.log(
      `[startChatSession] Updating studyLanguage from ${socket.studyLanguage} to ${studyLanguage}`
    );
    socket.studyLanguage = studyLanguage;
  }

  // Update bot service with current user context
  socket.botService.uiLanguage = socket.uiLanguage;
  socket.botService.studyLanguage = socket.studyLanguage;
  socket.botService.userName = socket.decoded.username;

  // Reset history (this will also reset mode)
  socket.botService.resetHistory();

  console.log(
    "[startChatSession] Languages set - UI:",
    socket.uiLanguage,
    "Study:",
    socket.studyLanguage
  );
  console.log(
    "[startChatSession] Mode before vocab check:",
    socket.botService.mode
  );

  // Initialize vocabulary practice session if in vocab mode
  if (vocabMode && practiceContext && selectedVocabularyIds) {
    try {
      console.log("[VocabSession] Starting vocabulary practice session", {
        practiceContext,
        vocabCount: selectedVocabularyIds.length,
        minTurns,
        minVocabUsed,
      });

      // Route based on practice context type
      let vocabularyItems;

      if (practiceContext.type === "assignment") {
        const { assignmentId } = practiceContext;

        // Load assignment and vocabulary items
        const assignment = await Assignment.findById(assignmentId).lean();
        if (!assignment) {
          socket.emit(CHAT_EVENTS.START_CHAT_SESSION_ERROR, {
            message: "Assignment not found",
          });
          return;
        }

        // Filter vocabulary items (includes all assignment vocabulary)
        vocabularyItems = assignment.vocabulary.filter((item) =>
          selectedVocabularyIds.includes(item._id.toString())
        );
      } else if (practiceContext.type === "list") {
        const { listId, userId } = practiceContext;

        // Load list and vocabulary items
        const list = await List.findById(listId).lean();
        if (!list) {
          socket.emit(CHAT_EVENTS.START_CHAT_SESSION_ERROR, {
            message: "List not found",
          });
          return;
        }

        // Filter vocabulary items
        vocabularyItems = list.vocabulary.filter((item) =>
          selectedVocabularyIds.includes(item._id.toString())
        );
      } else {
        socket.emit(CHAT_EVENTS.START_CHAT_SESSION_ERROR, {
          message: "Unknown practice context type",
        });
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
        minVocabUsed:
          minVocabUsed || Math.max(5, Math.ceil(vocabularyItems.length * 0.6)),
        studentId: socket.decoded._id,
        startedAt: new Date(),
        hasEmittedEligible: false,
      };

      // Configure bot service for vocabulary mode
      const vocabWords = vocabularyItems
        .map((item) => item.studyLanguageText)
        .join(", ");

      console.log(
        "[VocabSession] Switching to vocabMode from:",
        socket.botService.mode
      );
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
      socket.emit(CHAT_EVENTS.PRACTICE_SESSION_ERROR, {
        message: "Failed to start vocabulary practice session",
      });
    }
  } else {
    // Ensure normal chat mode is set when not in vocab mode
    console.log(
      "[startChatSession] Normal chat mode - ensuring default settings"
    );
    socket.botService.mode = "grammarCorrection";
    socket.botService.vocabWords = undefined;

    // Clean up any existing vocab session
    if (socket.vocabSession) {
      console.log("[startSession] Cleaning up previous vocab session");
      delete socket.vocabSession;
    }
  }

  socket.emit(CHAT_EVENTS.CHAT_SESSION_STARTED, {});
  console.log(
    "[startSession] Final state - Languages:",
    "UI:",
    socket.uiLanguage,
    "/",
    socket.botService.uiLanguage,
    "Study:",
    socket.studyLanguage,
    "/",
    socket.botService.studyLanguage,
    "User:",
    socket.botService.userName,
    "Mode:",
    socket.botService.mode,
    "VocabMode:",
    vocabMode
  );
};

const handleResetChatHistory = (socket) => async () => {
  console.log("[resetChatHistory] Resetting chat history");
  if (!socket.botService) {
    console.log("[resetChatHistory] BotService not found, creating new instance");
    socket.botService = new BotService();
    socket.botService.uiLanguage = socket.uiLanguage;
    socket.botService.studyLanguage = socket.studyLanguage;
    socket.botService.userName = socket.decoded.username;
  }

  // Reset history (this will reset mode to default)
  socket.botService.resetHistory();

  // Clean up vocab session if exists
  if (socket.vocabSession) {
    console.log("[resetChatHistory] Cleaning up vocab session");
    delete socket.vocabSession;
  }

  console.log("[resetChatHistory] State after reset - Mode:", socket.botService.mode);
  socket.emit(CHAT_EVENTS.CHAT_HISTORY_RESET);
}

const handleAudioMessage = (socket) => async (data) => {
  const { messageId, audioData, exerciseId, getTranscription, fileExtension, language, prompt } = data;
  const extension = fileExtension || '.m4a'; // Default to .m4a if not provided
  // Use provided language or fall back to socket's studyLanguage for exercise transcriptions
  const transcriptionLanguage = language || (getTranscription ? socket.studyLanguage : null);
  console.log("audioMessage received - messageId:", messageId, "exerciseId:", exerciseId, "hasAudioData:", !!audioData, "audioDataSize:", audioData?.byteLength || 0, "format:", extension, "language:", transcriptionLanguage, "prompt:", prompt);

  if (!audioData) {
    console.error("No audioData provided in audioMessage event");
    socket.emit(CHAT_EVENTS.BOT_MESSAGE, {
      messageId: messageId,
      exerciseId: exerciseId,
      sender: "system",
      text: "Error: No audio data received",
    });
    return;
  }

  if (audioData.byteLength === 0) {
    console.error("Empty audioData buffer received");
    socket.emit(CHAT_EVENTS.BOT_MESSAGE, {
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
      socket.emit(CHAT_EVENTS.BOT_MESSAGE, {
        messageId: messageId,
        exerciseId: exerciseId,
        sender: "system",
        text: "",
        transcriptionFailed: true,
        error: "Transcription failed. Please try again.",
      });
    } else {
      // For chat, emit error notification instead of cluttering chat with system messages
      socket.emit(CHAT_EVENTS.TRANSCRIPTION_ERROR, {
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
  socket.emit(CHAT_EVENTS.BOT_MESSAGE, {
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
};

const handleTextMessage = (socket) => async (data) => {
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
};

const handleTranslateMessage = (socket) => async (data) => {
  const translationService = new TranslationService();
  const { text, messageId } = data;
  console.log("text", text);
  const translatedText = await translationService.translate(
    text,
    socket.uiLanguage
  );
  socket.emit(CHAT_EVENTS.MESSAGE_TRANSLATED, { messageId: messageId, text: translatedText });
};

const handleExplainWord = (socket) => async (data) => {
  // const botService = new BotService(socket.uiLanguage, socket.studyLanguage);
  // const { message, word, messageId } = data;
  // const displayText = await botService.explainWord(message, word);
  socket.botService.uiLanguage = socket.uiLanguage;
  socket.botService.studyLanguage = socket.studyLanguage;
  const { message, word, messageId } = data;
  const displayText = await socket.botService.explainWord(message, word);
  socket.emit(CHAT_EVENTS.WORD_EXPLAINED, {
    messageId: messageId,
    displayText: displayText,
    explainedWord: word,
  });
};

const handleGenerateSuggestions = (socket) => async (data) => {
  const suggestions = await socket.botService.generateSuggestions();
  socket.emit(CHAT_EVENTS.SUGGESTIONS_GENERATED, {
    suggestions: suggestions,
  });
};

export default {
  handleStartChatSession,
  handleResetChatHistory,
  handleAudioMessage,
  handleTextMessage,
  handleTranslateMessage,
  handleExplainWord,
  handleGenerateSuggestions,
};
