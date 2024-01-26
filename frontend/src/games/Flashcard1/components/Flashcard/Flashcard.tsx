import React, { useState, useCallback, useRef, useEffect } from "react";
import FlashcardProps from "../../interfaces/IFlashcard";
import "./Flashcard.scss";

// added
// manualFlipRef?: React.MutableRefObject<() => void>;
// borderRadius?: string;
// jsx elements for frontHTML and backHTML

// removed
// default styles like padding, border radius and flex alignment for content

function Flashcard({
  frontHTML,
  frontCardStyle,
  frontContentStyle,
  backHTML,
  backCardStyle,
  backContentStyle,
  className = "",
  style,
  height,
  borderRadius = "1rem",
  width,
  onCardFlip = (state = false) => {},
  manualFlipRef = useRef(() => {}),
}: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isManualFlipActive, setIsManualFlipActive] = useState(false);

  useEffect(() => {
    console.log(
      "useEffect - isFlipped:",
      isFlipped,
      "manualFlipRef:",
      manualFlipRef.current
    );

    if (
      manualFlipRef.current !== null &&
      typeof manualFlipRef.current === "function"
      // manualFlipRef.current !== (() => {})
    ) {
      setIsManualFlipActive(true);

      manualFlipRef.current = () => {
        setIsFlipped(!isFlipped);
        onCardFlip(!isFlipped);
      };
    } else {
      setIsManualFlipActive(false);
    }
  }, [isFlipped, manualFlipRef, onCardFlip]);

  function onManualFlip() {
    console.log("Manual flip triggered. Current isFlipped:", isFlipped);

    setIsFlipped(!isFlipped);
    onCardFlip(!isFlipped);
  }

  if (manualFlipRef.current !== null) {
    manualFlipRef.current = onManualFlip;
  }
  // console.log(
  //   "Rendering Flashcard. isFlipped:",
  //   isFlipped,
  //   "isManualFlipActive:",
  //   isManualFlipActive
  // );

  return (
    <div
      className={`FlashcardWrapper ${className}`}
      style={{
        height: height,
        width: width,
        ...style,
      }}
    >
      <div
        className={`FlashcardWrapper__item ${
          isFlipped ? "FlashcardWrapper__item--flip" : ""
        }`}
        style={{
          borderRadius: borderRadius,
        }}
        onClick={() => {
          console.log(
            "Card clicked. isFlipped:",
            isFlipped,
            "isManualFlipActive:",
            isManualFlipActive
          );
          setIsFlipped(!isFlipped);
          onCardFlip(!isFlipped);
        }}
      >
        <div
          className="FlashcardWrapper__item--front"
          style={{
            ...frontCardStyle,
            cursor: isManualFlipActive ? "default" : "pointer",
          }}
        >
          {typeof frontHTML !== "string" ? (
            <div
              className="FlashcardWrapper__item--content"
              style={frontContentStyle}
            >
              {frontHTML}
            </div>
          ) : (
            <div
              className="FlashcardWrapper__item--content"
              dangerouslySetInnerHTML={{ __html: frontHTML }}
              style={frontContentStyle}
            />
          )}
        </div>
        <div
          className="FlashcardWrapper__item--back"
          style={{
            ...backCardStyle,
            cursor: isManualFlipActive ? "default" : "pointer",
          }}
        >
          {typeof backHTML !== "string" ? (
            <div
              className="FlashcardWrapper__item--content"
              style={backContentStyle}
            >
              {backHTML}
            </div>
          ) : (
            <div
              className="FlashcardWrapper__item--content"
              dangerouslySetInnerHTML={{ __html: backHTML }}
              style={backContentStyle}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default Flashcard;
