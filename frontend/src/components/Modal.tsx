import React, { FC, ReactElement } from "react";
import "../styles/Modal.css";
interface ModalProps {
  open: boolean;
  onClose: () => void;
  onSave?: () => void;
  editableContent: string;
  setEditableContent: (content: string) => void;
}

export default function Modal(props: ModalProps): ReturnType<FC> {
  return (
    <div
      className={`${"modal"} ${props.open ? "display-block" : "display-none"}`}
    >
      <div className="modal-main">
        {/* style the title give it some margin and center it*/}
        <h1 className="modal-title text-2xl font-bold mb-3 mt-3">
          Chatbot Instructions
        </h1>

        <textarea
          // There should be some margin the boarder and the text
          className="modal-textarea  w-full h-80 p-2 border-2 border-black"
          value={props.editableContent}
          onChange={(e) => props.setEditableContent(e.target.value)}
        />
        <div className="modal-footer">
          <button type="button" className="btn" onClick={props.onClose}>
            Close
          </button>
          <button type="button" className="btn" onClick={props.onSave}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
