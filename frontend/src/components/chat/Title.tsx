import { useState } from "react";
import axios from "axios";
import { REST_URL } from "../../config";

type Props = {
  setMessages: any;
  token: string;
};

function Title({ setMessages, token }: Props) {
  const [isResetting, setIsResetting] = useState(false);

  // const url = `http://localhost:8000/reset?token=${token}`;
  const url = `${REST_URL}reset?token=${token}`;

  // Reset conversation
  const resetConversation = async () => {
    setIsResetting(true);

    await axios
      .get(url, {
        headers: {
          "Content-Type": "application/json",
        },
      })
      .then((res) => {
        if (res.status == 200) {
          setMessages([]);
        }
      })
      .catch(() => {});

    setIsResetting(false);
  };

  // "flex justify-between items-center w-full p-12 bg-sky-800 text-white font-bold shadow"
  // TODO justify it to the right
  return (
    <div className="flex justify-end w-full p-3 bg-violet-500 text-gray-100 font-bold shadow">
      <button
        onClick={resetConversation}
        className={
          "transition-all duration-300  hover:text-red-500 " +
          (isResetting && "animate-pulse")
        }>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-5 h-5">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
          />
        </svg>
      </button>
    </div>
  );
}

export default Title;
