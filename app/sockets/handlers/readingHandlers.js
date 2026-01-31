import { READING_EVENTS } from "../events/readingEvents.js";
import { preGenerateReadingExercise } from '../../utils/readingExercisePreGeneration.js';
import ReadingExerciseProgress from "../../models/assignments/ReadingExerciseProgress.js";
import ListReadingProgress from "../../models/lists/ListReadingProgress.js";
import StudentAssignmentProgress from "../../models/assignments/StudentAssignmentProgress.js";
import TranslationService from "../../services/translationService.js";
import SpeechService from "../../services/speechService.js";

const handleStartReadingExercise = (socket, io) => async (data) => {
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

            socket.emit(READING_EVENTS.READING_TEXT_GENERATED, {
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

            socket.emit(READING_EVENTS.READING_TEXT_GENERATED, {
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
        socket.emit(READING_EVENTS.START_READING_EXERCISE_ERROR, {
            message: "Failed to generate reading text",
        });
    }
};

const handleExplainWordInReading = (socket, io) => async (data) => {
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

        socket.emit(READING_EVENTS.WORD_EXPLAINED_IN_READING, {
            word,
            explanation,
        });

    } catch (error) {
        console.error("[ReadingExercise] Error explaining word:", error);
        socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
            message: "Failed to explain word",
        });
    }
}

const handleTranslateSentenceInReading = (socket, io) => async (data) => {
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

        socket.emit(READING_EVENTS.SENTENCE_TRANSLATED_IN_READING, {
            sentence,
            translation,
        });

    } catch (error) {
        console.error("[ReadingExercise] Error translating sentence:", error);
        socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
            message: "Failed to translate sentence",
        });
    }
};

const handlePronounceSentenceInReading = (socket, io) => async (data) => {
    try {
        const { sentence, attemptId, sentenceId } = data;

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

        socket.emit(READING_EVENTS.SENTENCE_PRONOUNCED_IN_READING, {
            sentence,
            sentenceId,
            blobUrl: `data:audio/wav;base64,${base64}`,
            arrayBuffer: base64,
        });

    } catch (error) {
        console.error("[ReadingExercise] Error pronouncing sentence:", error);
        socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
            message: "Failed to pronounce sentence",
        });
    }
};

const handleEvaluateReadingAnswer = (socket, io) => async (data) => {
    try {
        const { attemptId, questionId, answer, questionText } = data;
        console.log("[ReadingAnswer] Evaluating answer", { attemptId, questionId });

        if (!attemptId || !questionId || !answer) {
            socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
                message: "Missing required data for evaluating answer",
            });
            return;
        }

        // Get the reading text from socket session
        const readingText = socket.readingText;
        if (!readingText) {
            console.error("[ReadingAnswer] No reading text found in session");
            socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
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
}`; const response = await socket.botService.chatModel.invoke([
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
        socket.emit(READING_EVENTS.READING_ANSWER_EVALUATED, {
            isCorrect: evaluation.isCorrect,
            evaluation: evaluation.evaluation
        });

    } catch (error) {
        console.error("[ReadingAnswer] Error evaluating answer:", error);
        socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
            message: "Failed to evaluate answer",
        });
    }
};

const handleCompleteReadingExercise = (socket, io) => async (data) => {
    try {
        const { attemptId, timeSpent, score, totalQuestions, correctAnswers } = data;
        console.log("[ReadingExercise] Completing exercise", { attemptId, score });

        if (!attemptId) {
            socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
                message: "Missing attempt ID",
            });
            return;
        }

        // Get practice context from socket
        const practiceContext = socket.readingAttempt?.practiceContext;
        if (!practiceContext) {
            socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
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
                socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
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

            socket.emit(READING_EVENTS.READING_EXERCISE_COMPLETED, {
                score,
                timeSpent,
                newDifficultyLevel: progress.currentDifficultyLevel,
                correctAnswers,
                totalQuestions
            });

            // Trigger pre-generation for next exercise (async, non-blocking)
            console.log("[ReadingExercise] Triggering pre-generation for next exercise");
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
                socket.emit(READING_EVENTS.READING_EXERCISE_COMPLETED, {
                    score,
                    timeSpent,
                    newDifficultyLevel: readingProgress.currentDifficultyLevel,
                    correctAnswers,
                    totalQuestions
                });

                // Trigger pre-generation for next exercise (async, non-blocking)
                console.log("[ReadingExercise] Triggering pre-generation for next list exercise");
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

                socket.emit(READING_EVENTS.READING_EXERCISE_COMPLETED, {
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
        socket.emit(READING_EVENTS.READING_EXERCISE_ERROR, {
            message: "Failed to complete exercise",
        });
    }
};


export default {
    handleStartReadingExercise,
    handleExplainWordInReading,
    handleTranslateSentenceInReading,
    handlePronounceSentenceInReading,
    handleEvaluateReadingAnswer,
    handleCompleteReadingExercise,
};