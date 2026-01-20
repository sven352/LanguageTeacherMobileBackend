import { VOCABULARY_PRACTICE_EVENTS } from "../events/vocabularyPracticeEvents.js";
import Assignment from "../../models/assignments/assignments.js";
import StudentAssignmentProgress from "../../models/assignments/StudentAssignmentProgress.js";
import UserListProgress from "../../models/lists/UserListProgress.js";
import { ObjectId } from "mongodb";
import SessionExerciseBuilder from "../../services/SessionExerciseBuilder.js";
import ExerciseResult from "../../models/assignments/ExerciseResult.js";
import evaluateUserAnswer from "../../services/tutor/nodes/evaluateUserAnswer.js";
import vocabularyTransformer from "../../utils/vocabularyTransformer.js";

const handleStartPracticeSession = (socket, io) => async (data) => {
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

        // Load assignment with populated vocabulary
        const assignment = await Assignment.findById(assignmentId)
            .populate('vocabulary.vocabularySourceId')
            .lean();
        
        if (!assignment) {
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_PRACTICE_SESSION_ERROR, { message: "Assignment not found" });
            return;
        }

        // Transform populated vocabulary back to flat structure
        const transformedAssignment = {
            ...assignment,
            vocabulary: vocabularyTransformer.transformVocabularyForFrontend(assignment.vocabulary)
        };

        // Filter selected vocabulary items - if empty array, use all vocabulary
        const selectedVocabulary = selectedVocabularyIds && selectedVocabularyIds.length > 0
            ? transformedAssignment.vocabulary.filter(item =>
                selectedVocabularyIds.includes(item._id.toString())
            )
            : transformedAssignment.vocabulary;

        if (selectedVocabulary.length === 0) {
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_PRACTICE_SESSION_ERROR, { message: "No vocabulary items available" });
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
                vocabularyProgress: transformedAssignment.vocabulary.map(item => ({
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
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_PRACTICE_SESSION_ERROR, { message: "Failed to generate exercises" });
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

        // Emit exercises to frontend
        socket.emit(VOCABULARY_PRACTICE_EVENTS.VOCABULARY_EXERCISES_GENERATED, {
            exercises,
            sessionId: exercise_session_id,
            assignmentId: assignmentId.toString(),
            studyLanguage: assignment.studyLanguage, // Include for accurate audio transcription
        });

    } catch (error) {
        console.error("[startPracticeSession] Error:", error);
        socket.emit(VOCABULARY_PRACTICE_EVENTS.START_PRACTICE_SESSION_ERROR, {
            message: error.message || "Failed to start practice session"
        });
    }
};

const handleStartListPracticeSession = (socket, io) => async (data) => {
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

        // Get the user list with populated vocabulary
        const List = (await import("../../models/lists/List.js")).default;
        const userList = await List.findById(listId)
            .populate('vocabulary.vocabularySourceId')
            .lean();
            
        if (!userList) {
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_LIST_PRACTICE_SESSION_ERROR, { message: "List not found" });
            return;
        }

        // Transform populated vocabulary back to flat structure
        const transformedList = {
            ...userList,
            vocabulary: vocabularyTransformer.transformVocabularyForFrontend(userList.vocabulary)
        };

        // Verify ownership
        if (transformedList.ownerId.toString() !== userId.toString()) {
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_LIST_PRACTICE_SESSION_ERROR, { message: "Unauthorized" });
            return;
        }

        // Get or create progress
        let progress = await UserListProgress.findOne({ userId, listId });
        if (!progress) {
            progress = new UserListProgress({
                userId,
                listId,
                vocabularyProgress: transformedList.vocabulary.map(item => ({
                    vocabularyItemId: item._id,
                    attemptsCount: 0,
                    correctCount: 0,
                    incorrectCount: 0,
                    status: 'not_started'
                }))
            });
            await progress.save();
        }

        // Get vocabulary items - already loaded in transformedList.vocabulary
        const vocabularyItems = transformedList.vocabulary;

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
                const remaining = transformedList.vocabulary
                    .map(item => item._id.toString())
                    .filter(id => !selectedVocabularyIds.includes(id))
                    .sort(() => Math.random() - 0.5)
                    .slice(0, sessionSize - selectedVocabularyIds.length);
                selectedVocabularyIds = [...selectedVocabularyIds, ...remaining];
            }
        } else {
            // Random selection
            console.log(`[startListPracticeSession] Using random selection`);
            selectedVocabularyIds = transformedList.vocabulary
                .map(item => item._id.toString())
                .sort(() => Math.random() - 0.5)
                .slice(0, Math.min(sessionSize, transformedList.vocabulary.length));
        }

        const selectedVocabulary = vocabularyItems.filter(v =>
            selectedVocabularyIds.includes(v._id.toString())
        );

        console.log(`[startListPracticeSession] Building exercises for ${selectedVocabulary.length} items with skill filter: ${skillFilter}`);

        // Build exercises using the scoring system
        const exerciseBuilder = new SessionExerciseBuilder(
            transformedList.studyLanguage,
            transformedList.knownLanguage,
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
            socket.emit(VOCABULARY_PRACTICE_EVENTS.START_LIST_PRACTICE_SESSION_ERROR, { message: "Failed to generate exercises" });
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

        console.log(`[startListPracticeSession] Generated ${exercises.length} exercises for list ${listId}`);

        socket.emit(VOCABULARY_PRACTICE_EVENTS.LIST_VOCABULARY_EXERCISES_GENERATED, {
            exercises,
            sessionId: exercise_session_id,
            listId: listId.toString(),
            studyLanguage: userList.studyLanguage
        });

    } catch (error) {
        console.error("[startListPracticeSession] Error:", error);
        socket.emit(VOCABULARY_PRACTICE_EVENTS.START_LIST_PRACTICE_SESSION_ERROR, {
            message: error.message || "Failed to start list practice session"
        });
    }
};

const handleEvaluateExerciseAnswer = (socket, io) => async (data) => {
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
            socket.emit(VOCABULARY_PRACTICE_EVENTS.EVALUATE_EXERCISE_ANSWER_ERROR, {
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

                // // Invalidate cache
                // const cacheKey = `${userId}-${assignmentId}`;
                // if (classifiedVocabCache.has(cacheKey)) {
                //     classifiedVocabCache.delete(cacheKey);
                //     console.log(`[evaluateExerciseAnswer] Invalidated classification cache for ${cacheKey}`);
                // }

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

        // Emit evaluation result
        socket.emit(VOCABULARY_PRACTICE_EVENTS.EXERCISE_ANSWER_EVALUATED, {
            exerciseId,
            isCorrect,
            feedback,
            progress: progressResult,
        });

    } catch (error) {
        console.error("[evaluateExerciseAnswer] Error:", error);
        socket.emit(VOCABULARY_PRACTICE_EVENTS.EVALUATE_EXERCISE_ANSWER_ERROR, {
            message: error.message || "Failed to evaluate answer"
        });
    }
};


export default {
    handleStartPracticeSession,
    handleStartListPracticeSession,
    handleEvaluateExerciseAnswer
};