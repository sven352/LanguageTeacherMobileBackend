import React, { useEffect, useRef } from "react";
import SendPromptButton from "./SendPromptButton"; // Assume this is already defined
import RecordIcon from "./RecordIcon";
import TextareaAutosize from "react-textarea-autosize";
import SuggestionButton from "./SuggestionButton";
import { clear } from "console";

interface SendPromptInputProps {
  prompt: string;
  setPrompt: React.Dispatch<React.SetStateAction<string>>;
  handleSendPrompt: () => void;
  handleMicClick: () => void;
  useMic: boolean;
  showSuggestions: boolean;
  setShowSuggestions: React.Dispatch<React.SetStateAction<boolean>>;
}

const SendPromptInput: React.FC<SendPromptInputProps> = ({
  prompt,
  setPrompt,
  handleSendPrompt,
  handleMicClick,
  useMic,
  showSuggestions,
  setShowSuggestions,
}) => {
  // focus on text field
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.focus();
    }
  }, []);

  return (
    <div className="flex w-full mb-2 mt-2 items-center justify-center">
      <SuggestionButton useMic={useMic} showSuggestions={showSuggestions} setShowSuggestions={setShowSuggestions} />

      <TextareaAutosize
        ref={ref}
        value={prompt}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
            setPrompt(e.target.value);
        }}
        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
          if (e.key === "Enter") {
            e.stopPropagation(); 
            e.preventDefault();
            handleSendPrompt();
          }
        }}
        placeholder="Enter your message"
        className="text-field break-words"
        style={{
          backgroundColor: "rgba(133, 133, 133, 0.2)",
          caretColor: "rgba(91, 33, 182, 0.6)",
          color: "rgba(0, 0, 0, 1)",
          resize: "none",
          overflow: "hidden",
          // height: "auto",
          // height: "scrollHeight",
        }}
      />
      {/* render sendbutton or microphone icon depending on whether something is writtin in input field */}
      {prompt.length > 0 ? (
        <SendPromptButton handleSendPrompt={handleSendPrompt} />
      ) : (
        <button className="mic-icon-button" onClick={handleMicClick}>
          <RecordIcon width="24" height="24" />
        </button>
      )}
    </div>
  );
};

export default SendPromptInput;
