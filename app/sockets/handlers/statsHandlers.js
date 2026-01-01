import { STATS_EVENTS } from '../events/statsEvents.js';
import databaseService from '../../services/databaseService.js';
import StudentAssignmentProgress from '../../models/assignments/StudentAssignmentProgress.js';
import UserListProgress from '../../models/lists/UserListProgress.js';
import { getClassifiedVocabularyForUI } from '../../utils/assignmentProgressHelpers.js';

// Cache for getClassifiedVocabulary to prevent duplicate rapid-fire calls
const classifiedVocabCache = new Map();
const CACHE_TTL = 2000; // 2 seconds

const handleLoadClassifiedVocabulary = (socket, io) => async (data) => {
    try {
        const { assignmentId, listId } = data;
        const userId = socket.decoded._id;
        const targetId = assignmentId || listId;
        const cacheKey = `${userId}-${targetId}`;

        // Check cache to prevent duplicate rapid-fire calls
        const cached = classifiedVocabCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
            console.log("[loadClassifiedVocabulary] Using cached result (duplicate call prevented)");
            socket.emit(STATS_EVENTS.CLASSIFIED_VOCABULARY_LOADED, cached.data);
            return;
        }

        console.log("[loadClassifiedVocabulary]", { assignmentId, listId, userId });

        // Load assignment or list
        let vocabularyContainer;
        let progress;

        if (assignmentId) {
            vocabularyContainer = await databaseService.loadAssignment(assignmentId);
            if (!vocabularyContainer) {
                console.error("[loadClassifiedVocabulary] Assignment not found");
                return;
            }
            progress = await StudentAssignmentProgress.findOne({ studentId: userId, assignmentId });
        } else if (listId) {
            vocabularyContainer = await databaseService.loadList(listId);
            if (!vocabularyContainer) {
                console.error("[loadClassifiedVocabulary] List not found");
                return;
            }
            progress = await UserListProgress.findOne({ userId, listId });
        } else {
            console.error("[loadClassifiedVocabulary] Neither assignmentId nor listId provided");
            return;
        }

        // Get classified vocabulary (works for both assignments and lists)
        const classified = await getClassifiedVocabularyForUI(userId, targetId, vocabularyContainer, progress);

        console.log("[loadClassifiedVocabulary] Buckets:", classified.summary);

        // Cache the result
        classifiedVocabCache.set(cacheKey, {
            data: classified,
            timestamp: Date.now()
        });

        // Clean up old cache entries after a delay
        setTimeout(() => {
            classifiedVocabCache.delete(cacheKey);
        }, CACHE_TTL);

        socket.emit(STATS_EVENTS.CLASSIFIED_VOCABULARY_LOADED, classified);
    } catch (error) {
        console.error("[loadClassifiedVocabulary] Error:", error);
    }
};


const handleLoadRankInfo = (socket, io) => async (data) => {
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
            socket.emit(STATS_EVENTS.LOAD_RANK_INFO_ERROR, {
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
            const { getAllRankInfo } = await import('../../utils/rankSystem.js');
            const rankInfo = getAllRankInfo({
                vocabGamesPlayed: 0,
                readingWordsRead: 0,
                speakingWordsProduced: 0
            });

            console.log("[getRankInfo] No progress found, sending default rank info");
            socket.emit(STATS_EVENTS.RANK_INFO_LOADED, { rankInfo });
            return;
        }

        // Get rank info from progress (both models have getRankInfo method)
        const rankInfo = await progress.getRankInfo();

        console.log("[getRankInfo] Sending rank info:", {
            rankInfo,
            rankMetrics: progress.rankMetrics,
            progressType: listId ? 'list' : 'assignment'
        });

        socket.emit(STATS_EVENTS.RANK_INFO_LOADED, { rankInfo });

    } catch (error) {
        console.error("[getRankInfo] Error:", error);
        console.error("[getRankInfo] Error stack:", error.stack);
        socket.emit(STATS_EVENTS.LOAD_RANK_INFO_ERROR, {
            message: "Failed to retrieve rank information"
        });
    }
};

const handleLoadRankLeaderboard = (socket, io) => async (data) => {
    try {
        const { assignmentId, competency = 'vocabulary', limit = 10 } = data;

        console.log("[getRankLeaderboard]", { assignmentId, competency, limit });

        const metricField = {
            vocabulary: 'rankMetrics.vocabGamesPlayed',
            reading: 'rankMetrics.readingWordsRead',
            speaking: 'rankMetrics.speakingWordsProduced'
        }[competency];

        if (!metricField) {
            socket.emit(STATS_EVENTS.LOAD_RANK_LEADERBOARD_ERROR, {
                message: `Invalid competency: ${competency}`
            });
            return;
        }

        const leaderboard = await StudentAssignmentProgress.find({ assignmentId })
            .sort({ [metricField]: -1 })
            .limit(limit)
            .populate('studentId', 'username firstName lastName')
            .lean();

        const { getAllRankInfo } = await import('../../utils/rankSystem.js');
        const leaderboardWithRanks = leaderboard.map(progress => ({
            student: progress.studentId,
            metrics: progress.rankMetrics,
            rankInfo: getAllRankInfo(progress.rankMetrics || {
                vocabGamesPlayed: 0,
                readingWordsRead: 0,
                speakingWordsProduced: 0
            })
        }));

        socket.emit(STATS_EVENTS.RANK_LEADERBOARD_LOADED, {
            competency,
            leaderboard: leaderboardWithRanks
        });

    } catch (error) {
        console.error("[getRankLeaderboard] Error:", error);
        socket.emit(STATS_EVENTS.LOAD_RANK_LEADERBOARD_ERROR, {
            message: "Failed to retrieve leaderboard"
        });
    }
};

export default {
    handleLoadClassifiedVocabulary,
    handleLoadRankInfo,
    handleLoadRankLeaderboard,
};