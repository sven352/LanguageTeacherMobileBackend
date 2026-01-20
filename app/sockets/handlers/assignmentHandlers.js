import { ASSIGNMENT_EVENTS } from "../events/assignmentEvents.js";
import { preGenerateReadingExercise } from '../../utils/readingExercisePreGeneration.js';
import vocabularyTransformer from "../../utils/vocabularyTransformer.js";
import databaseService from "../../services/databaseService.js";
import StudentAssignmentProgress from "../../models/assignments/StudentAssignmentProgress.js";
import { calculateAssignmentStats, calculateClassAssignmentStats, getVocabularyItemsWithStats, getVocabularyItemsWithClassStats } from "../../utils/assignmentStats.js";



const handleUpdateAssignmentStatus = (socket, io) => async (data) => {
    try {
        const { assignmentId, status } = data;
        const userId = socket.decoded._id;
        console.log("updateAssignmentStatus:", assignmentId, "status:", status, "userId:", userId);

        const result = await databaseService.updateAssignmentStatus(assignmentId, status, userId);

        socket.emit(ASSIGNMENT_EVENTS.ASSIGNMENT_STATUS_UPDATED, { assignmentId, status, classId: result.classId });
    } catch (error) {
        console.error("Error updating assignment status:", error);
        socket.emit(ASSIGNMENT_EVENTS.UPDATE_ASSIGNMENT_STATUS_ERROR, { message: error.message || "Failed to update assignment status" });
    }
};

const handleDeleteAssignment = (socket, io) => async (data) => {
    try {
        const { assignmentId } = data;
        const userId = socket.decoded._id;
        console.log("deleteAssignment:", assignmentId, "userId:", userId);

        const result = await databaseService.deleteAssignment(assignmentId, userId);

        socket.emit(ASSIGNMENT_EVENTS.ASSIGNMENT_DELETED, { assignmentId, classId: result.classId });
    } catch (error) {
        console.error("Error deleting assignment:", error);
        socket.emit(ASSIGNMENT_EVENTS.DELETE_ASSIGNMENT_ERROR, { message: error.message || "Failed to delete assignment" });
    }
};

const handleLoadListOfAssignments = (socket, io) => async (data) => {
    try {
        const { classId, appMode } = data;
        const userId = socket.decoded._id;
        console.log("loadListOfAssignments: classId:", classId, "userId:", userId, "appMode:", appMode);
        const assignments = await databaseService.loadListOfAssignments(classId);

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

            socket.emit(ASSIGNMENT_EVENTS.LIST_OF_ASSIGNMENTS_LOADED, { assignments: assignmentsWithStats });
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

            socket.emit(ASSIGNMENT_EVENTS.LIST_OF_ASSIGNMENTS_LOADED, { assignments: assignmentsWithStats });
        }
    } catch (error) {
        console.error("Error loading assignments list:", error);
        socket.emit(ASSIGNMENT_EVENTS.LOAD_LIST_OF_ASSIGNMENTS_ERROR, { message: error.message || "Failed to load assignments list" });
    }
};

const handleLoadAssignment = (socket, io) => async (data) => {
    try {
        const { assignmentId, appMode } = data;
        const userId = socket.decoded._id;
        console.log("loadAssignment: assignmentId", assignmentId, "userId:", userId, "appMode:", appMode);

        const assignment = await databaseService.loadAssignment(assignmentId);
        if (!assignment) {
            socket.emit(ASSIGNMENT_EVENTS.LOAD_ASSIGNMENT_ERROR, { message: "Assignment not found" });
            return;
        }

        // Check if user is a teacher viewing class stats
        if (appMode === 'teacher') {
            // Get all student progress for this assignment
            const allProgress = await StudentAssignmentProgress.find({
                assignmentId
            });

            // Transform vocabulary for frontend compatibility first
            const transformedAssignment = vocabularyTransformer.transformDataForFrontend(assignment);

            // Add class-aggregated stats to assignment and vocabulary items
            const assignmentWithStats = {
                ...transformedAssignment,
                stats: allProgress.length > 0
                    ? await calculateClassAssignmentStats(allProgress, transformedAssignment)
                    : null,
                vocabulary: allProgress.length > 0
                    ? await getVocabularyItemsWithClassStats(allProgress, transformedAssignment.vocabulary, transformedAssignment)
                    : transformedAssignment.vocabulary
            };

            socket.emit(ASSIGNMENT_EVENTS.ASSIGNMENT_LOADED, { assignment: assignmentWithStats });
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

            // Transform vocabulary for frontend compatibility first
            const transformedAssignment = vocabularyTransformer.transformDataForFrontend(assignment);

            // Add stats to assignment and vocabulary items
            const vocabularyWithStats = progress
                ? getVocabularyItemsWithStats(progress, transformedAssignment.vocabulary)
                : transformedAssignment.vocabulary;

            console.log(`[loadAssignment] Vocabulary items with stats:`, {
                totalItems: vocabularyWithStats.length,
                firstItemStats: vocabularyWithStats[0]?.stats
            });

            const assignmentWithStats = {
                ...transformedAssignment,
                stats: progress ? await calculateAssignmentStats(progress, userId, assignmentId) : null,
                vocabulary: vocabularyWithStats
            };

            socket.emit(ASSIGNMENT_EVENTS.ASSIGNMENT_LOADED, { assignment: assignmentWithStats });

            // Trigger pre-generation for reading exercise if not already done (async, non-blocking)
            console.log("[loadAssignment] Checking if reading exercise needs pre-generation");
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
        socket.emit(ASSIGNMENT_EVENTS.LOAD_ASSIGNMENT_ERROR, { message: error.message || "Failed to load assignment" });
    }
};


export default {
    handleUpdateAssignmentStatus,
    handleDeleteAssignment,
    handleLoadListOfAssignments,
    handleLoadAssignment
};
