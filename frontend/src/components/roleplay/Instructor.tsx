import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../../context/chatContext';
import './Instructor.css';

declare global {
    interface Window {
        hasRun: number;
    }
}

const Instructor = () => {
    const { socket, subtopic, setSubtopic, topic, category } = useChat();
    const [modalOpen, setModalOpen] = useState(true);
    const [tasks, setTasks] = useState<string[]>([]);
    const [currentTask, setCurrentTask] = useState<string>('');
    const [intro, setIntro] = useState<string>('');

    const tasksRef = useRef<string[]>([]);
    const navigate = useNavigate();

    // Sync the ref with the current state
    useEffect(() => {
        tasksRef.current = tasks;
    }, [tasks]);

    // Handle starting the session
    const handleStart = () => {
        setModalOpen(false);
        socket.emit('startSession', {roleplayActive: true}); //{ studyLanguage: 'en', uiLanguage: 'en', mode: 'roleplay', topic: 'topic' });
    };

    // Fetch tasks when component is mounted
    useEffect(() => {
        const getTasks = () => {
            socket.emit('getRoleplayTasks', { category, topic, subtopic });
        };

        if (window.hasRun % 2 === 0) {
            getTasks();
            window.hasRun = 1; // Set a flag on window to ensure it runs only once in dev
        } else {
            window.hasRun = 0;
        }
    }, [socket, category, topic, subtopic]); // Added socket, category, and topic to dependencies

    useEffect(() => {
        // get tasks from bakcend on tasksReset event
        socket.on('tasksReset', () => {
            console.log(tasks)
            setCurrentTask(tasks[0]);
        })
    }, [socket]);
        

    // Setup socket event listeners
    useEffect(() => {
        const handleTasksCreated = (data: { roleplayTasks: string[], roleplayIntro: string }) => {
            const { roleplayTasks, roleplayIntro } = data;
            setIntro(roleplayIntro.replace('intro:', ''));
            setTasks(roleplayTasks);
            setCurrentTask(roleplayTasks[0]);
        };

        const handleTaskCompleted = (data: { task: string }) => {
            const currentTasks = tasksRef.current;
            const index = currentTasks.indexOf(data.task);
            if (index < currentTasks.length - 1) {
                setCurrentTask(currentTasks[index + 1]);
            } else {
                console.log('Roleplay completed');
                setSubtopic('');
                navigate(-1);
                // Optionally reopen modal or handle completion
                // setModalOpen(true);
            }
        };

        socket.on('roleplayTasksCreated', handleTasksCreated);
        socket.on('roleplayTaskCompleted', handleTaskCompleted);

        // Clean up listeners when the component unmounts or dependencies change
        return () => {
            socket.off('roleplayTasksCreated', handleTasksCreated);
            socket.off('roleplayTaskCompleted', handleTaskCompleted);
        };
    }, [socket]); // Ensures re-binding of events when socket changes

    // Component for displaying the quest modal
    const QuestModal = () => (
        <div className="modal-overlay">
            {intro !== "" ? (
                <div className="quest-modal">
                    <div className="intro-text">{intro}</div>
                    <div className="tasks-container">
                        {tasks.map((task, index) => (
                            <div key={task + index} className="task">{index + 1 + ". " + task}</div>
                        ))}
                    </div>
                    <button className="start-button" onClick={handleStart}>Start Session</button>
                </div>
            ) : (
                <div className="loading-container">
                    <div className='loading-text'>Creating Roleplay</div>
                    <div className='loader'></div>
                </div>
            )}
        </div>
    );

    // Component for displaying current task
    const TaskBox = () => (
        <div>
            <div className="task-box">{currentTask}</div>
            <div className="tasks-container">
                {tasks.map((task, index) => (
                    <div key={task + index} className="task">{index + 1 + ". " + task}</div>
                ))}
            </div>
        </div>
    );

    return (
        modalOpen ? <QuestModal /> : <TaskBox />
    );
}

export default Instructor;
