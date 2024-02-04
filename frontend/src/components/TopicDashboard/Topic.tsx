// Topic.tsx
import React, { useState, useEffect, useRef } from "react";
import { ContextMenu } from "./ContextMenu";
import TopicPage from "../../pages/TopicPage";

interface TopicProps {
  id: number;
  name: string;
  onDelete: (id: number) => void;
  onNameChange: (id: number, newName: string) => void;
  contextMenu: { id: number; top: number; left: number } | null;
  setContextMenu: React.Dispatch<
    React.SetStateAction<{ id: number; top: number; left: number } | null>
  >;
  isSelected: boolean;
  onSelect: (id: number) => void;
}

export const Topic: React.FC<TopicProps> = ({
  id,
  name,
  onDelete,
  onNameChange,
  contextMenu,
  setContextMenu,
  onSelect,
  isSelected,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editedName, setEditedName] = useState<string>(name);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData("text/plain", id.toString()); // Store the topic ID
  };

  const handleClick = () => {
    onSelect(id);
    console.log("Topic clicked", id);
  };

  const handleRightClick = (
    e: React.MouseEvent<HTMLDivElement, MouseEvent>
  ) => {
    e.preventDefault(); // prevents browsers default context menu
    setContextMenu({ id, top: e.clientY, left: e.clientX });
  };

  const handleRename = () => {
    setIsEditing(true);
    setContextMenu(null);
  };

  const handleEdit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && editedName !== name) {
      onNameChange(id, editedName);
      setIsEditing(false);
    }
  };

  let pressTimer: NodeJS.Timeout;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    // Start a timer. If it finishes, it's a long press
    pressTimer = setTimeout(() => {
      setContextMenu({
        id: id,
        top: e.touches[0].clientY, // Use touch event coordinates
        left: e.touches[0].clientX,
      });
    }, 1000); // 1 second to trigger long press
  };

  const handleTouchEnd = () => {
    // If touch ends before timer finishes, clear the timer
    clearTimeout(pressTimer);
  };

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (isEditing && !inputRef.current?.contains(e.target as Node)) {
        setIsEditing(false);
      }
    };
    const handleDocumentClick = () => setContextMenu(null);

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("click", handleDocumentClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [isEditing, contextMenu]);

  const openTopic = () => {
    TopicPage();
  };

  useEffect(() => inputRef.current?.focus(), [isEditing]);

  return (
    <div
      className={`topic ${isSelected ? "selected" : ""}`}
      onContextMenu={handleRightClick}
      onClick={handleClick}
      draggable="true"
      onDragStart={handleDragStart}>
      {isEditing ? (
        <input
          ref={inputRef}
          value={editedName}
          onChange={(e) => setEditedName(e.target.value)}
          onKeyDown={handleEdit}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        />
      ) : (
        name
      )}
      {contextMenu?.id === id && (
        <ContextMenu
          {...contextMenu}
          onClose={() => setContextMenu(null)}
          onDelete={() => onDelete(id)}
          onRename={handleRename}
        />
      )}
    </div>
  );
};
