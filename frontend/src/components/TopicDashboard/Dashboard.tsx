// Dashboard.tsx
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Topic } from "./Topic";
import FlipMove from "react-flip-move";
import "./TopicStyles.css";

interface Subtopic {
  id: number;
  name: string;
}

interface Topic {
  id: number;
  name: string;
  subtopics: Subtopic[];
  onSelect?: (id: number) => void;
}

const initialTopics: Topic[] = [
  {
    id: 1,
    name: "Haushalt",
    subtopics: [
      { id: 11, name: "Waschmaschine" },
      { id: 12, name: "Staubsauger" },
    ],
  },
  {
    id: 2,
    name: "Zoo",
    subtopics: [
      { id: 21, name: "Löwe" },
      { id: 22, name: "Zebra" },
    ],
  },
  {
    id: 3,
    name: "Job",
    subtopics: [
      { id: 31, name: "Arzt" },
      { id: 32, name: "Lehrer" },
    ],
  },
  // ... other topics
];

export const Dashboard: React.FC = () => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [topics, setTopics] =
    useState<{ id: number; name: string; subtopics: Subtopic[] }[]>(
      initialTopics
    );
  const [newTopicName, setNewTopicName] = useState<string>("");
  const [isAddingTopic, setIsAddingTopic] = useState<boolean>(false);
  const [contextMenu, setContextMenu] = useState<{
    id: number;
    top: number;
    left: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const selectedTopic = topics.find((topic) => topic.id === selectedTopicId);
  const selectedTopicSubtopics = selectedTopic ? selectedTopic.subtopics : [];
  const [selectedSubtopicId, setSelectedSubtopicId] = useState<number | null>(
    null
  );

  const handleSelectTopic = (id: number) => {
    setSelectedTopicId(id);
  };

  const addTopic = useCallback(() => {
    if (newTopicName.trim() !== "") {
      const newTopic = {
        id: Date.now(),
        name: newTopicName,
        subtopics: [],
      };
      setTopics((prev) => [...prev, newTopic]);
      setNewTopicName("");
      setIsAddingTopic(false);
    }
  }, [newTopicName]);

  const removeTopic = useCallback((id: number) => {
    setTopics((prev) => prev.filter((topic) => topic.id !== id));
  }, []);

  const updateTopicName = useCallback((id: number, newName: string) => {
    setTopics((prev) =>
      prev.map((topic) =>
        topic.id === id ? { ...topic, name: newName } : topic
      )
    );
  }, []);

  // This function is called whenever a dragged element is over a valid drop target.
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const draggedElement = e.target as HTMLDivElement;
    const draggedTopicId = parseInt(e.dataTransfer.getData("text/plain"));
    const draggedTopicIndex = topics.findIndex(
      (topic) => topic.id === draggedTopicId
    );

    // Check if the dragged topic's center is within any topic's bounding box
    topics.forEach((topic, index) => {
      if (topic.id === draggedTopicId) return; // Skip the dragged topic itself

      const topicElement = document.getElementById(`topic-${topic.id}`);
      if (topicElement && index !== draggedTopicIndex) {
        const rect = topicElement.getBoundingClientRect();
        const centerX = e.clientX;
        const centerY = e.clientY;

        if (
          centerX >= rect.left &&
          centerX <= rect.right &&
          centerY >= rect.top &&
          centerY <= rect.bottom
        ) {
          setHoveredIndex(index); // Set the potential end-topic index
        }
      }
    });
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    // When the dragged item leaves an element, remove the hover effect
    setHoveredIndex(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault(); // Prevent default behavior to allow drop

    const draggedTopicId = parseInt(e.dataTransfer.getData("text/plain"), 10);
    const draggedTopicIndex = topics.findIndex(
      (topic) => topic.id === draggedTopicId
    );

    if (draggedTopicIndex === -1) {
      return; // Exit if the dragged topic was not found
    }

    let endTopicIndex = -1;
    for (let i = 0; i < topics.length; i++) {
      if (topics[i].id === draggedTopicId) {
        continue; // Skip the start-topic itself
      }

      const topicElement = document.getElementById(`topic-${topics[i].id}`);
      if (topicElement) {
        const topicRect = topicElement.getBoundingClientRect();
        const centerX = e.clientX;
        const centerY = e.clientY;

        if (
          centerX >= topicRect.left &&
          centerX <= topicRect.right &&
          centerY >= topicRect.top &&
          centerY <= topicRect.bottom
        ) {
          endTopicIndex = i;
          break; // Found the end-topic
        }
      }
    }

    if (endTopicIndex !== -1 && draggedTopicIndex !== endTopicIndex) {
      setTopics((prevTopics) => {
        const newTopics = [...prevTopics];
        const draggedTopic = newTopics.splice(draggedTopicIndex, 1)[0];
        console.log("draggedTopicIndex", draggedTopicIndex);
        console.log("endTopicIndex", endTopicIndex);

        // Adjust end-topic index for upward movement
        const adjustedEndTopicIndex =
          draggedTopicIndex > endTopicIndex ? endTopicIndex : endTopicIndex;

        newTopics.splice(adjustedEndTopicIndex, 0, draggedTopic);

        // Debugging
        // newTopics.forEach((topic, newIndex) => {
        //   const oldIndex = prevTopics.findIndex((t) => t.id === topic.id);
        //   if (newIndex !== oldIndex) {
        //     console.log(
        //       `Topic ID ${topic.id} moved from index ${oldIndex} to ${newIndex}`
        //     );
        //   }
        // });
        return newTopics;
      });
    }

    setHoveredIndex(null); // Reset the hovered index after the drop
  };

  const addSubtopic = useCallback((parentId: number, name: string) => {
    setTopics((prev) =>
      prev.map((topic) =>
        topic.id === parentId
          ? {
              ...topic,
              subtopics: [...topic.subtopics, { id: Date.now(), name: name }],
            }
          : topic
      )
    );
  }, []);

  const removeSubtopic = useCallback((parentId: number, subtopicId: number) => {
    setTopics((prev) =>
      prev.map((topic) =>
        topic.id === parentId
          ? {
              ...topic,
              subtopics: topic.subtopics.filter(
                (subtopic) => subtopic.id !== subtopicId
              ),
            }
          : topic
      )
    );
  }, []);

  const updateSubtopicName = useCallback(
    (parentId: number, subtopicId: number, newName: string) => {
      setTopics((prev) =>
        prev.map((topic) =>
          topic.id === parentId
            ? {
                ...topic,
                subtopics: topic.subtopics.map((subtopic) =>
                  subtopic.id === subtopicId
                    ? { ...subtopic, name: newName }
                    : subtopic
                ),
              }
            : topic
        )
      );
    },
    []
  );

  // Inside Dashboard.
  // Avoid pushing topics out of the dasboard container
  //
  return (
    <div>
      <div
        className="dashboard-container"
        onDragOver={handleDragOver} // Allows items to be dropped into the container
        onDragLeave={handleDragLeave} // Resets the hover effect when dragging leaves an element
        onDrop={handleDrop} // Handles the drop action
        style={{ minHeight: "100px" }} // Ensures there's a minimum height to allow drops
      >
        <FlipMove
          typeName="div"
          style={{ flexWrap: "nowrap", display: "flex" }}
        >
          {topics.map((topic, index) => (
            <div
              id={`topic-${topic.id}`}
              key={topic.id}
              draggable="true"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`topic-container ${
                hoveredIndex === index ? "hovered" : ""
              }`}
              style={{ margin: "10px" }}
            >
              <Topic
                id={topic.id}
                name={topic.name}
                onDelete={removeTopic}
                onNameChange={updateTopicName}
                contextMenu={contextMenu}
                setContextMenu={setContextMenu}
                isSelected={selectedTopicId === topic.id}
                //Toggle the selected topic
                onSelect={() =>
                  setSelectedTopicId((prev) =>
                    prev === topic.id ? null : topic.id
                  )
                }
              />
            </div>
          ))}
        </FlipMove>

        {/* Conditionally render subtopics row */}
        {selectedTopicId && selectedTopicSubtopics.length > 0 && (
          <div
            className="dashboard-container subtopics-container" // Added a new class for additional styling
            style={{ marginTop: "20px" }} // Ensure there's some space between the two rows
          >
            <FlipMove typeName="div" style={{ display: "flex" }}>
              {selectedTopicSubtopics.map((subtopic) => (
                <div
                  id={`subtopic-${subtopic.id}`}
                  key={subtopic.id}
                  className="topic-container"
                  style={{ margin: "10px" }}
                >
                  <Topic
                    id={subtopic.id}
                    name={subtopic.name}
                    onDelete={() =>
                      removeSubtopic(selectedTopicId, subtopic.id)
                    }
                    onNameChange={(id, newTopicName) =>
                      updateSubtopicName(
                        selectedTopicId,
                        subtopic.id,
                        newTopicName
                      )
                    }
                    // Subtopics don't need to select further subtopics, so no onSelect here
                    isSelected={selectedSubtopicId === subtopic.id}
                    onSelect={() =>
                      setSelectedSubtopicId((prev) =>
                        prev === subtopic.id ? null : subtopic.id
                      )
                    }
                    contextMenu={contextMenu}
                    setContextMenu={setContextMenu}
                  />
                </div>
              ))}
            </FlipMove>
          </div>
        )}

        {isAddingTopic ? (
          <input
            className="topic-input"
            ref={inputRef}
            type="text"
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            placeholder="Enter topic name"
            onKeyDown={(e) => e.key === "Enter" && addTopic()}
          />
        ) : (
          <button
            className="add-topic-placeholder"
            onClick={() => setIsAddingTopic(true)}
          >
            +
          </button>
        )}
      </div>
    </div>
  );
};
