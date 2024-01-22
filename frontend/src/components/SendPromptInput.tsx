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
  <div className="flex mb-4 items-center justify-center">
    <input
      value={prompt}
      onChange={(e) => setPrompt(e.target.value)}
      placeholder="Enter your message"
      className="w-2/4 p-3 rounded-full border"
      style={{ backgroundColor: "#F5F3FF" }}
    />
    <SendPromptButton handleSendPrompt={handleSendPrompt} />
  </div>
);

export default SendPromptInput;
