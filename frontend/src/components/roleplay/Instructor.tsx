import React, {useState} from 'react'
import './Instructor.css'





const Instructor = () => {
     const [modalOpen, setModalOpen] = useState(true)
     const QuestModal = ({text}: {text: string}) => { // Add type annotation to 'text' parameter
        return (
            <div 
            className="modal-overlay">
                <div className="quest-modal">
                    {text}
                    <button className="start-button"  onClick={() => setModalOpen(false)}>Start Session</button>
                </div>
            </div>
        )
        }   
    return (
        modalOpen ? (<QuestModal text="Your task is the following"/>) : (<div className="flex flex-row w-full h-6 bg-orange-300"/>)
    )
}

export default Instructor