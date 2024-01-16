import React, { useState } from "react";
import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
import { Message } from "../types/MessageType";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
}

const MessageList: React.FC<MessageListProps> = ({ messages, isLoading }) => (
  <div className="mt-5 px-5">
    {messages.map((message, index) => (
      <div
        key={message.id || index}
        className={`flex ${
          message.sender === "bot" ? "justify-start" : "justify-end"
        }`}>
        <div className="flex flex-col mt-4 max-w-lg">
          <div
            className={`border p-4 ${
              message.sender === "bot" ? "bg-gray-100" : "bg-violet-100"
            } rounded-md shadow`}>
            <div className="mb-2">{message.text}</div>
            <AudioPlayer blobUrl={message.blobUrl} />
          </div>
        </div>
      </div>
    ))}

    {messages.length === 0 && !isLoading && (
      <div className="text-center font-light italic mt-10">
        Send a message...
      </div>
    )}
    {isLoading && (
      <div className="text-center font-light italic mt-10 animate-pulse">
        Loading...
      </div>
    )}
  </div>
);

export default MessageList;
// /////////////
// import React, { useState } from "react";
// import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
// import { Message } from "../types/MessageType";

// interface MessageListProps {
//   messages: Message[];
//   isLoading: boolean;
// }

// const MessageList: React.FC<MessageListProps> = ({ messages, isLoading }) => {
//   // State to track which message's dropdown is open
//   const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

//   // Function to toggle dropdown visibility for a specific message
//   const toggleDropdown = (messageId: string) => {
//     if (openDropdownId === messageId) {
//       setOpenDropdownId(null); // Close the dropdown if it's already open
//     } else {
//       setOpenDropdownId(messageId); // Open the dropdown for the clicked message
//     }
//   };

//   // Dropdown component
//   const Dropdown = () => (
//     <div className="absolute bg-white shadow-md rounded p-3">
//       {/* Add your default text or list items here */}
//       This is the translation. This is the translation. This is the translation.
//       Are you happy? This is the translation. This is the translation. This is
//       the translation. Are you happy? This is the translation. This is the
//       translation. This is the translation. Are you happy?
//     </div>
//   );

//   return (
//     <div className="mt-5 px-5 relative">
//       {" "}
//       {/* Add relative to position the dropdown */}
//       {messages.map((message, index) => (
//         <div
//           key={message.id || index}
//           className={`flex ${
//             message.sender === "bot" ? "justify-start" : "justify-end"
//           }`}>
//           <div className="flex flex-col mt-4 max-w-lg">
//             <div
//               className={`border p-4 ${
//                 message.sender === "bot" ? "bg-gray-100" : "bg-violet-100"
//               } rounded-md shadow relative`}>
//               <div className="mb-2">{message.text}</div>
//               <AudioPlayer blobUrl={message.blobUrl} />
//               {/* Dropdown Arrow */}
//               <div
//                 className="absolute top-0 right-0 mt-2 mr-2 cursor-pointer"
//                 onClick={() => toggleDropdown(message.id || index.toString())}>
//                 <svg
//                   className="w-4 h-4"
//                   viewBox="0 0 20 20"
//                   fill="currentColor">
//                   <path
//                     fillRule="evenodd"
//                     d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
//                     clipRule="evenodd"
//                   />
//                 </svg>
//               </div>
//               {/* Dropdown for the specific message */}
//               {openDropdownId === (message.id || index.toString()) && (
//                 <Dropdown />
//               )}
//             </div>
//           </div>
//         </div>
//       ))}
//       {/* Rest of your component */}
//     </div>
//   );
// };

// export default MessageList;

///////////////////////
// import React, { useState } from "react";
// import AudioPlayer from "./AudioPlayer"; // Assume this is defined in AudioPlayer.tsx
// import { Message } from "../types/MessageType";

// interface MessageListProps {
//   messages: Message[];
//   isLoading: boolean;
// }

// const MessageList: React.FC<MessageListProps> = ({ messages, isLoading }) => {
//   // State to handle dropdown visibility
//   const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);

//   // Function to toggle dropdown visibility
//   const toggleDropdown = () => {
//     setIsDropdownOpen(!isDropdownOpen);
//   };

//   // Dropdown component
//   const Dropdown = () => (
//     <div
//       className={`absolute bg-white shadow-md rounded p-3 ${
//         isDropdownOpen ? "" : "hidden"
//       }`}>
//       {/* Add your default text or list items here */}
//       Default Text
//     </div>
//   );

//   return (
//     <div className="mt-5 px-5 relative">
//       {" "}
//       {/* Add relative to position the dropdown */}
//       {messages.map((message, index) => (
//         <div
//           key={message.id || index}
//           className={`flex ${
//             message.sender === "bot" ? "justify-start" : "justify-end"
//           }`}>
//           <div className="flex flex-col mt-4 max-w-lg">
//             <div
//               className={`border p-4 ${
//                 message.sender === "bot" ? "bg-gray-100" : "bg-violet-100"
//               } rounded-md shadow relative`}>
//               {" "}
//               {/* Add relative here */}
//               <div className="mb-2">{message.text}</div>
//               <AudioPlayer blobUrl={message.blobUrl} />
//               {/* Dropdown Arrow */}
//               <div
//                 className="absolute top-0 right-0 mt-2 mr-2 cursor-pointer"
//                 onClick={toggleDropdown}>
//                 <svg
//                   className="w-4 h-4"
//                   viewBox="0 0 20 20"
//                   fill="currentColor">
//                   <path
//                     fillRule="evenodd"
//                     d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
//                     clipRule="evenodd"
//                   />
//                 </svg>
//               </div>
//               {/* Dropdown */}
//               {isDropdownOpen && <Dropdown />}
//             </div>
//           </div>
//         </div>
//       ))}
//       {/* Rest of your component */}
//     </div>
//   );
// };

// export default MessageList;
