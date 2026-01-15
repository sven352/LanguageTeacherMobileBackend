import User from "../models/User.js";
import synthesizeAndStoreAudio from "./audioService.js";
import Classes from "../models/classRoomManagement/Classes.js";
import Lesson from "../models/lessons/Lessons.js";
import Assignment from "../models/assignments/assignments.js";
import StudentAssignmentProgress from "../models/assignments/StudentAssignmentProgress.js";
import ReadingExerciseProgress from "../models/assignments/ReadingExerciseProgress.js";
import VocabularyUsageLog from "../models/VocabularyUsageLog.js";
import ExerciseResult from "../models/assignments/ExerciseResult.js";
import lessonBuilder from "./lessonBuilder.js";
import { List, UserListProgress, ListReadingProgress } from "../models/lists/index.js";


// class management
const loadListOfClasses = async (userId, appMode) => {
    console.log("getClasses userId", userId, "appMode", appMode)
    // if appmode is "teacher", get classes where userId is in teacherIds
    // if appmode is "student", get classes where userId is in studentIds
    let query = {};
    if (appMode === "teacher") {
        query = { teacherIds: userId };
    } else if (appMode === "student") {
        query = { studentIds: userId };
    } else {
        // For "user" or any other appMode, return empty array
        // Users in private mode should not have access to any classes
        console.log("User with appMode", appMode, "has no class access");
        return [];
    }
    return await Classes.find(query);
}

const addClass = async (userId, title, subject) => {
    const invitationCode = Math.random().toString(36).substring(2, 19).toUpperCase();
    const newClass = new Classes({
        createdBy: userId,
        teacherIds: [userId],
        title: title,
        subject: subject,
        inviteCode: invitationCode
    })
    return await newClass.save();
}

const joinClass = async (userId, code) => {
    // check if class exists
    const classDetails = await Classes.findOne({ inviteCode: code });
    if (!classDetails) {
        throw new Error(`Class not found with code: ${code}`);
    }
    // check if user is already in the class
    if (classDetails.studentIds.includes(userId)) {
        throw new Error("User is already in the class");
    }
    classDetails.studentIds.push(userId);
    return await classDetails.save();
}

const getStudents = async (classId) => {
    // get list of student id from class and then retrieve student details
    const classDetails = await Classes.findById(classId);
    console.log("classId", classId)
    console.log("classDetails", classDetails)
    if (!classDetails) return [];
    const studentIds = classDetails.studentIds;
    const students = await User.find({ _id: { $in: studentIds } });
    console.log("students", students)
    console.log("studentIds")
    return students;
}

const loadClass = async (classId) => {
    const classDetails = await Classes.findById(classId);
    return classDetails;
}

// Lesson management
const createLesson = async ({ title, studyLanguage, knownLanguage, ownerId, prompt, uploads = [], vocabulary = null }) => {
    let finalVocabulary;

    if (vocabulary && vocabulary.length > 0) {
        // User provided vocabulary (from preview), generate audio for it
        console.log("Generating audio for provided vocabulary items...");
        finalVocabulary = await lessonBuilder.addAudioToVocabularyItems(vocabulary, studyLanguage, knownLanguage);
    } else {
        // No vocabulary provided, generate it from scratch with audio
        console.log("Generating vocabulary from prompt...");
        finalVocabulary = await lessonBuilder.generateVocabListFromPromptAndUploads(prompt, uploads, studyLanguage, knownLanguage);
    }

    const newLesson = new Lesson({
        title,
        studyLanguage,
        knownLanguage,
        ownerId,
        prompt,
        uploads,
        vocabulary: finalVocabulary,
        status: "draft",
    });
    return await newLesson.save();
};

const loadListOfLessons = async (userId) => {
    return await Lesson.find({ ownerId: userId })
        .select('_id title studyLanguage knownLanguage')
        .sort({ createdAt: -1 });
};


const loadLesson = async (lessonId) => {
    return await Lesson.findById(lessonId);
};

// Lightweight version for assignment vocabulary - excludes audio files
const loadLessonVocabulary = async (lessonId) => {
    const lesson = await Lesson.findById(lessonId)
        .select('_id title studyLanguage knownLanguage vocabulary._id vocabulary.studyLanguageText vocabulary.translationText vocabulary.category');
    return lesson;
};

const updateLesson = async (lessonId, updates) => {
    return await Lesson.findByIdAndUpdate(
        lessonId,
        { $set: updates },
        { new: true }
    );
};

const deleteLesson = async (lessonId) => {
    console.log(`[deleteLesson] Attempting to delete lesson with ID: ${lessonId}`);
    const deletedLesson = await Lesson.findByIdAndDelete(lessonId);
    if (deletedLesson) {
        console.log(`[deleteLesson] Successfully deleted lesson: "${deletedLesson.title}" (ID: ${lessonId})`);
    } else {
        console.log(`[deleteLesson] Lesson not found with ID: ${lessonId}`);
    }
    return deletedLesson;
};

const addVocabularyToLesson = async (lessonId, vocabularyItems) => {
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
        throw new Error("Lesson not found");
    }

    // Generate audio for each vocabulary item if not provided
    for (const item of vocabularyItems) {
        if (!item.studyLanguageAudio && item.studyLanguageText) {
            try {
                item.studyLanguageAudio = await synthesizeAndStoreAudio(
                    lesson.studyLanguage,
                    item.studyLanguageText
                );
            } catch (error) {
                console.error("Failed to generate study language audio:", error);
            }
        }
        if (!item.translationAudio && item.translationText) {
            try {
                item.translationAudio = await synthesizeAndStoreAudio(
                    lesson.knownLanguage,
                    item.translationText
                );
            } catch (error) {
                console.error("Failed to generate translation audio:", error);
            }
        }
    }

    lesson.vocabulary.push(...vocabularyItems);
    return await lesson.save();
};

const updateVocabularyItem = async (lessonId, vocabularyItemId, updates) => {
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
        throw new Error("Lesson not found");
    }

    const vocabItem = lesson.vocabulary.id(vocabularyItemId);
    if (!vocabItem) {
        throw new Error("Vocabulary item not found");
    }

    // Update fields
    Object.assign(vocabItem, updates);

    // Regenerate audio if text changed
    if (updates.studyLanguageText && updates.studyLanguageText !== vocabItem.studyLanguageText) {
        try {
            vocabItem.studyLanguageAudio = await synthesizeAndStoreAudio(
                lesson.studyLanguage,
                updates.studyLanguageText
            );
        } catch (error) {
            console.error("Failed to generate study language audio:", error);
        }
    }
    if (updates.translationText && updates.translationText !== vocabItem.translationText) {
        try {
            vocabItem.translationAudio = await synthesizeAndStoreAudio(
                lesson.knownLanguage,
                updates.translationText
            );
        } catch (error) {
            console.error("Failed to generate translation audio:", error);
        }
    }

    return await lesson.save();
};

const deleteVocabularyItem = async (lessonId, vocabularyItemId) => {
    console.log(`[deleteVocabularyItem] Attempting to delete vocabulary item ${vocabularyItemId} from lesson ${lessonId}`);
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
        console.log(`[deleteVocabularyItem] Lesson not found: ${lessonId}`);
        throw new Error("Lesson not found");
    }

    const vocabItem = lesson.vocabulary.find(item => item._id.toString() === vocabularyItemId.toString());
    if (!vocabItem) {
        console.log(`[deleteVocabularyItem] Vocabulary item not found: ${vocabularyItemId}`);
        throw new Error("Vocabulary item not found");
    }

    console.log(`[deleteVocabularyItem] Deleting vocabulary item: "${vocabItem.studyLanguageText}"`);
    lesson.vocabulary = lesson.vocabulary.filter(item => item._id.toString() !== vocabularyItemId.toString());
    const updatedLesson = await lesson.save();
    console.log(`[deleteVocabularyItem] Successfully deleted vocabulary item. Remaining items: ${updatedLesson.vocabulary.length}`);
    return updatedLesson;
};

const assignLessonToClass = async ({ lessonId, classId, vocabulary, startDate, endDate, ownerId }) => {
    // 1. Fetch original lesson
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) throw new Error("Lesson not found");

    // 2. Filter and transform vocabulary
    // vocabulary input is [{ vocabularyId, isMandatory }]
    const selectedVocabIds = new Set(vocabulary.map(v => v.vocabularyId));
    const vocabMap = new Map(vocabulary.map(v => [v.vocabularyId, v.isMandatory]));

    const newVocabulary = lesson.vocabulary
        .filter(item => selectedVocabIds.has(item._id.toString()))
        .map(item => ({
            studyLanguageText: item.studyLanguageText,
            studyLanguageAudio: item.studyLanguageAudio,
            translationText: item.translationText,
            translationAudio: item.translationAudio,
            notes: item.notes,
            category: vocabMap.get(item._id.toString()) ? "mandatory" : "optional",
        }));

    // 3. Create Assignment
    const assignment = new Assignment({
        title: lesson.title,
        studyLanguage: lesson.studyLanguage,
        knownLanguage: lesson.knownLanguage,
        ownerId: ownerId,
        classId: classId,
        lessonId: lessonId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        prompt: lesson.prompt,
        uploads: lesson.uploads, // Copy uploads
        vocabulary: newVocabulary,
        status: "active"
    });

    await assignment.save();
    return assignment;
};


// Optimized endpoint: Load only essential fields for assignment list (without vocabulary)
const loadListOfAssignments = async (classId) => {
    const assignments = await Assignment.find({ classId })
        .select('_id title startDate endDate status description studyLanguage knownLanguage vocabulary._id vocabulary.length')
        .sort({ createdAt: -1 })
        .lean();

    // Add vocabulary count without loading full vocabulary array
    const assignmentsWithCount = await Promise.all(
        assignments.map(async (assignment) => {
            return {
                ...assignment,
                vocabularyCount: assignment?.vocabulary?.length || 0
            };
        })
    );

    return assignmentsWithCount;
};

const loadAssignment = async (assignmentId) => {
    return await Assignment.findById(assignmentId).lean();
};

// List management for user mode
const createList = async ({ title, studyLanguage, knownLanguage, ownerId, prompt, uploads = [], vocabulary = null, listType = 'lesson' }) => {
    let finalVocabulary;

    if (vocabulary && vocabulary.length > 0) {
        // User provided vocabulary (from preview), generate audio for it
        console.log("Generating audio for provided vocabulary items...");
        finalVocabulary = await lessonBuilder.addAudioToVocabularyItems(vocabulary, studyLanguage, knownLanguage);
    } else {
        // No vocabulary provided, generate it from scratch with audio
        console.log("Generating vocabulary from prompt...");
        finalVocabulary = await lessonBuilder.generateVocabListFromPromptAndUploads(prompt, uploads, studyLanguage, knownLanguage);
    }

    const newList = new List({
        title,
        studyLanguage,
        knownLanguage,
        ownerId,
        prompt,
        uploads,
        vocabulary: finalVocabulary,
        status: "active",
        listType,
    });
    return await newList.save();
};

const loadListOfLists = async (userId, studyLanguage = null) => {
    const query = { ownerId: userId, listType: 'lesson' };

    // Filter by studyLanguage if provided (for user mode)
    if (studyLanguage) {
        query.studyLanguage = studyLanguage;
        console.log("[loadListOfLists] Filtering lists by studyLanguage:", studyLanguage);
    }

    const lists = await List.find(query)
        .select('_id title description status studyLanguage knownLanguage lastPracticedAt totalPracticeSessions completionPercentage vocabulary._id vocabulary.length')
        .sort({ updatedAt: -1 })
        .lean();

    // show length of each list
    for (let list of lists) {
        console.log("list id:", list._id, "vocabulary length:", list.vocabulary.length);
    }
    // Add vocabulary count
    const listsWithCount = await Promise.all(
        lists.map(async (list) => {
            return {
                ...list,
                vocabularyCount: list?.vocabulary?.length || 0
            };
        })
    );

    return listsWithCount;
};

const loadListOfVocabularyBooks = async (userId) => {
    const query = { ownerId: userId, listType: 'vocabularyBook' };

    const vocabularyBooks = await List.find(query)
        .select('_id title description studyLanguage knownLanguage')
        .sort({ updatedAt: -1 })
        .lean();

    console.log("[loadListOfVocabularyBooks] Found", vocabularyBooks.length, "vocabulary books for user:", userId);

    return vocabularyBooks;
};

const loadList = async (listId) => {
    return await List.findById(listId).lean();
};

const deleteList = async (listId, userId) => {
    console.log(`[deleteList] Attempting to delete list: ${listId} by user: ${userId}`);

    // Find the list first to verify ownership
    const list = await List.findById(listId);
    if (!list) {
        throw new Error("List not found");
    }

    // Verify that the user is the owner of the list
    if (list.ownerId.toString() !== userId.toString()) {
        throw new Error("Unauthorized: You can only delete lists you created");
    }

    // Delete the list
    await List.findByIdAndDelete(listId);

    // Delete associated progress data
    await UserListProgress.deleteMany({ listId: listId });
    await ListReadingProgress.deleteMany({ listId: listId });
    await VocabularyUsageLog.deleteMany({ listId: listId });
    await ExerciseResult.deleteMany({ listId: listId });


    console.log(`[deleteList] Successfully deleted list: ${listId}`);
    return { success: true, listId };
};

const updateAssignmentStatus = async (assignmentId, status, userId) => {
    console.log(`[updateAssignmentStatus] Attempting to update assignment ${assignmentId} to status: ${status} by user: ${userId}`);

    // Validate status
    const validStatuses = ["active", "completed", "archived"];
    if (!validStatuses.includes(status)) {
        throw new Error("Invalid status. Must be one of: active, completed, archived");
    }

    // Find the assignment first to verify ownership
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
        throw new Error("Assignment not found");
    }

    // Verify that the user is the owner of the assignment
    if (assignment.ownerId.toString() !== userId.toString()) {
        throw new Error("Unauthorized: You can only update assignments you created");
    }

    // Update the status
    assignment.status = status;
    await assignment.save();

    console.log(`[updateAssignmentStatus] Successfully updated assignment ${assignmentId} to status: ${status}`);
    return { success: true, assignmentId, status, classId: assignment.classId };
};

const deleteAssignment = async (assignmentId, userId) => {
    console.log(`[deleteAssignment] Attempting to delete assignment with ID: ${assignmentId} by user: ${userId}`);
    // Find the assignment first to verify ownership
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
        throw new Error("Assignment not found");
    }

    // Verify that the user is the owner of the assignment
    if (assignment.ownerId.toString() !== userId.toString()) {
        throw new Error("Unauthorized: You can only delete assignments you created");
    }

    // Delete the assignment
    await Assignment.findByIdAndDelete(assignmentId);

    // Delete associated user data
    // from studentassignmentprogress
    await StudentAssignmentProgress.deleteMany({ assignmentId: assignmentId });
    // from readingExerciseProgress
    await ReadingExerciseProgress.deleteMany({ assignmentId: assignmentId });
    // from vocabulary_usage_logs
    await VocabularyUsageLog.deleteMany({ assignmentId: assignmentId });
    // from exerciseResults
    await ExerciseResult.deleteMany({ assignmentId: assignmentId });

    console.log(`[deleteAssignment] Successfully deleted assignment: ${assignmentId}`);
    return { success: true, assignmentId, classId: assignment.classId };
};

const removeStudentFromClass = async (classId, studentId, teacherId) => {
    console.log(`[removeStudentFromClass] Attempting to remove student ${studentId} from class ${classId} by teacher ${teacherId}`);

    // Find the class
    const classDetails = await Classes.findById(classId);
    if (!classDetails) {
        throw new Error("Class not found");
    }

    // Verify that the teacher is authorized (is the owner or is in teacherIds)
    const isAuthorized = classDetails.createdBy.toString() === teacherId.toString() ||
        classDetails.teacherIds.some(id => id.toString() === teacherId.toString());

    if (!isAuthorized) {
        throw new Error("Unauthorized: Only class teachers can remove students");
    }

    // Check if student is in the class
    if (!classDetails.studentIds.some(id => id.toString() === studentId.toString())) {
        throw new Error("Student not found in this class");
    }

    // Remove the student from the class
    classDetails.studentIds = classDetails.studentIds.filter(id => id.toString() !== studentId.toString());
    await classDetails.save();

    // remove any associated data for the student in this class
    await StudentAssignmentProgress.deleteMany({ classId: classId, studentId: studentId });
    await VocabularyUsageLog.deleteMany({ classId: classId, studentId: studentId });
    await ReadingExerciseProgress.deleteMany({ classId: classId, studentId: studentId });
    await ExerciseResult.deleteMany({ classId: classId, studentId: studentId });


    console.log(`[removeStudentFromClass] Successfully removed student ${studentId} from class ${classId}`);
    return { success: true, classId, studentId };
};

const deleteClass = async (classId, userId) => {
    console.log(`[deleteClass] Attempting to delete class: ${classId} by user: ${userId}`);

    // Find the class first to verify ownership
    const classDetails = await Classes.findById(classId);
    if (!classDetails) {
        throw new Error("Class not found");
    }

    // Verify that the user is the owner of the class (createdBy or in teacherIds)
    const isAuthorized = classDetails.createdBy.toString() === userId.toString() ||
        classDetails.teacherIds.some(id => id.toString() === userId.toString());

    if (!isAuthorized) {
        throw new Error("Unauthorized: Only class teachers can delete classes");
    }

    // Delete the class
    await Classes.findByIdAndDelete(classId);

    // Delete all associated data
    await Assignment.deleteMany({ classId: classId });
    await StudentAssignmentProgress.deleteMany({ classId: classId });
    await ReadingExerciseProgress.deleteMany({ classId: classId });
    await VocabularyUsageLog.deleteMany({ classId: classId });
    await ExerciseResult.deleteMany({ classId: classId });

    console.log(`[deleteClass] Successfully deleted class: ${classId}`);
    return { success: true, classId };
};

export default {
    loadListOfClasses,
    addClass,
    joinClass,
    getStudents,
    loadClass,
    removeStudentFromClass,
    deleteClass,
    // Lesson management
    createLesson,
    loadListOfLessons,
    loadLesson,
    loadLessonVocabulary,
    updateLesson,
    deleteLesson,
    addVocabularyToLesson,
    updateVocabularyItem,
    deleteVocabularyItem,
    assignLessonToClass,
    loadListOfAssignments,
    loadAssignment,
    updateAssignmentStatus,
    deleteAssignment,
    // List management for user mode
    createList,
    loadListOfLists,
    loadList,
    deleteList,
    loadListOfVocabularyBooks,
};




// const test = async () => {
//     await connectMongoDB();
//     // const grammarTopics = await getGrammarTopics("fr", ["A0"])
//     // console.log(grammarTopics)

//     // const vocabularyTopics = await getVocabularyTopics("fr", ["A0"])
//     // console.log(vocabularyTopics)

//     // const userGrammarTopics = await getUserGrammarTopics(1, "fr", ["A0"],)
//     // console.log(userGrammarTopics)

//     // const userVocabularyTopics = await getUserVocabularyTopics(1, "fr", ["A0"])
//     // console.log(userVocabularyTopics)

//     // const availableGrammarTopics = await getGrammarTopicsWithProgress(1, "fr", ["A0"])
//     // console.log(availableGrammarTopics)

//     // const availableVocabularyTopics = await getVocabularyTopicsWithProgress(1, "fr", ["A0"])
//     // console.log(availableVocabularyTopics)

//     const availableCorpus = await getCorpusWithProgress(1, "fr", ["A0"])
//     console.log(availableCorpus)

//     await disconnectMongoDB();
//     process.exit(0) // exit the script
// }

// await test()
