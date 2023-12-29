import React from "react";
import SendPromptButton from "./SendPromptButton"; // Assume this is already defined

interface SendPromptInputProps {
  prompt: string;
  setPrompt: React.Dispatch<React.SetStateAction<string>>;
  handleSendPrompt: () => void;
}

const SendPromptInput: React.FC<SendPromptInputProps> = ({
  prompt,
  setPrompt,
  handleSendPrompt,
}) => (
  <div className="mb-4">
    <input
      value={prompt}
      onChange={(e) => setPrompt(e.target.value)}
      placeholder="Enter your message"
      className="w-2/4 p-2 rounded-full border"
    />
    <SendPromptButton handleSendPrompt={handleSendPrompt} />
  </div>
);

export default SendPromptInput;
