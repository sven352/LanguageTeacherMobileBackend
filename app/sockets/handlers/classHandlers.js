import databaseService from "../../services/databaseService.js";
import { CLASS_EVENTS } from "../events/classEvents.js";

const handleLoadListOfClasses = (socket, io) => async (data) => {
    // load all classes from classes collection for the user
    try {
        const userId = socket.decoded._id;
        const { appMode } = data;
        const classes = await databaseService.loadListOfClasses(userId, appMode);
        socket.emit(CLASS_EVENTS.LIST_OF_CLASSES_LOADED, { classes });
    } catch (error) {
        console.error("Error loading classes:", error);
        socket.emit(CLASS_EVENTS.LOAD_LIST_OF_CLASSES_ERROR, { message: "Failed to load classes." });
    }
};

const handleAddClass = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { title, subject } = data;
        const newClass = await databaseService.addClass(userId, title, subject);
        socket.emit(CLASS_EVENTS.CLASS_ADDED, { classData: newClass });
    } catch (error) {
        // if error is due to duplicate key error, send a different message
        if (error.code === 11000) {
            socket.emit(CLASS_EVENTS.ADD_CLASS_ERROR, { message: "Class with the same title and subject already exists" });
        } else {
            socket.emit(CLASS_EVENTS.ADD_CLASS_ERROR, { message: "Failed to add class" });
        }
    }
};

const handleJoinClass = (socket, io) => async (data) => {
    try {
        const userId = socket.decoded._id;
        const { code } = data;
        console.log("joinClass", code);
        const joinedClass = await databaseService.joinClass(userId, code);
        socket.emit(CLASS_EVENTS.CLASS_JOINED, { classData: joinedClass });
    } catch (error) {
        // if error is due to duplicate key error, send a different message 
        socket.emit(CLASS_EVENTS.JOIN_CLASS_ERROR, { message: error.message });
    }
};

const handleLoadListOfStudents = (socket, io) => async (data) => {
    try {
        const { classId } = data;
        console.log("loadListOfStudents for classId:", classId);
        console.log("data", data);
        const students = await databaseService.getStudents(classId);
        console.log("loaded students", students);
        socket.emit(CLASS_EVENTS.LIST_OF_STUDENTS_LOADED, { students });
    } catch (error) {
        console.error("Error fetching students:", error);
        socket.emit(CLASS_EVENTS.LOAD_LIST_OF_STUDENTS_ERROR, { message: "Failed to fetch students." });
    }
};

const handleRemoveStudentFromClass = (socket, io) => async (data) => {
    try {
        const { classId, studentId } = data;
        const teacherId = socket.decoded._id;
        console.log("removeStudentFromClass:", { classId, studentId, teacherId });

        const result = await databaseService.removeStudentFromClass(classId, studentId, teacherId);

        // Fetch updated student list
        const students = await databaseService.getStudents(classId);

        socket.emit(CLASS_EVENTS.STUDENT_REMOVED_FROM_CLASS, {
            success: true,
            classId,
            studentId,
            students
        });
    } catch (error) {
        console.error("Error removing student from class:", error);
        socket.emit(CLASS_EVENTS.REMOVE_STUDENT_FROM_CLASS_ERROR, {
            message: error.message || "Failed to remove student from class"
        });
    }
};

const handleLoadClass = (socket, io) => async (data) => {
    try {
        const { classId } = data;
        const classDetails = await databaseService.loadClass(classId);
        socket.emit(CLASS_EVENTS.CLASS_LOADED, { classDetails: classDetails });
    } catch (error) {
        console.error("Error loading class:", error);
        socket.emit(CLASS_EVENTS.LOAD_CLASS_ERROR, { message: "Failed to load class." });
    }
};

const handleDeleteClass = (socket, io) => async (data) => {
    try {
        const { classId } = data;
        const userId = socket.decoded._id;
        console.log("deleteClass:", { classId, userId });

        const result = await databaseService.deleteClass(classId, userId);

        socket.emit(CLASS_EVENTS.CLASS_DELETED, { classId });
    } catch (error) {
        console.error("Error deleting class:", error);
        socket.emit(CLASS_EVENTS.DELETE_CLASS_ERROR, { message: error.message || "Failed to delete class" });
    }
};



export default {
    handleLoadListOfClasses,
    handleAddClass,
    handleJoinClass,
    handleLoadListOfStudents,
    handleRemoveStudentFromClass,
    handleLoadClass,
    handleDeleteClass,
};