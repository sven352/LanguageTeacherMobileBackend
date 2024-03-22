// ContextMenu.tsx
import React from "react";
import "./ContextMenu.css"; // For styling

interface ContextMenuProps {
  id: number;
  top: number;
  left: number;
  onClose: () => void;
  onDelete: () => void;
  onRename: () => void; // Added this prop
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  id,
  top,
  left,
  onClose,
  onDelete,
  onRename,
}) => {
  return (
    <div
      className="context-menu"
      style={{ position: "fixed", top: `${top}px`, left: `${left}px` }}
    >
      <ul>
        <li onClick={onDelete}>Delete</li>
        <li onClick={onRename}>Rename</li> {/* Added this list item */}
      </ul>
    </div>
  );
};
