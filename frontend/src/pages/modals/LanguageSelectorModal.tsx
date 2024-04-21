// import React, {useContext} from "react";


// // Import the SettingsContext
// import {AppSettingsContext} from "../../context/settings.ts";

// // Import the UserContext
// import {UserContext} from "../../context/user.ts";

// const LanguageSelectorModal = () => {
//     // Use the useContext hook to access the context
//     const {studyLanguage, setStudyLanguage, UILanguage, setUILanguage} = useContext(AppSettingsContext);
//     const {currentUser} = useContext(UserContext);
    
//     return (
//         <div>
//         <h1>Language Selector Modal</h1>
//         <p>Study Language: {studyLanguage}</p>
//         <p>UI Language: {UILanguage}</p>
//         <p>Current User: {currentUser?.username}</p>
//         </div>
//     );
// };

// export default LanguageSelectorModal;

// src/components/modals/LanguageSelectorModal.tsx

//////////////////////////////////////////////////////
// src/components/modals/LanguageSelectorModal.tsx

import React from "react";
import "./LanguageSelectorModal.css"; // Import your new CSS file
interface LanguageSelectorModalProps {
  onClose: () => void;  // Function to call to close the modal
}
const LanguageSelectorModal: React.FC<LanguageSelectorModalProps> = ({ onClose }) => {
//     const languages = [
//     { code: "de", name: "Deutsch" },
//     { code: "fr", name: "Français" },
//     { code: "it", name: "Italiano" },
//     { code: "us", name: "English" },
//     { code: "es", name: "Español" },
//     { code: "pt", name: "Português" },
//     { code: "ru", name: "Russian" },
//     { code: "jp", name: "Japanese" },
//     { code: "cn", name: "Chinese" },
//   ];
  const languages = [
    { code: "de", de: "Deutsch", fr: "Allemand", it: "Tedesco", en: "German", es: "Alemán", pt: "Alemão"},
    { code: "fr", de: "Französisch", fr: "Français", it: "Francese", en: "French", es: "Francés", pt: "Francês"},
    { code: "it", de: "Italienisch", fr: "Italien", it: "Italiano", en: "Italian", es: "Italiano", pt: "Italiano"},
    { code: "us", de: "Englisch", fr: "Anglais", it: "Inglese", en: "English", es: "Inglés", pt: "Inglês"},
    { code: "es", de: "Spanisch", fr: "Espagnol", it: "Spagnolo", en: "Spanish", es: "Español", pt: "Espanhol"},
    { code: "pt", de: "Portugiesisch", fr: "Portugais", it: "Portoghese", en: "Portuguese", es: "Portugués", pt: "Português"},
    { code: "ru", de: "Russisch", fr: "Russe", it: "Russo", en: "Russian", es: "Ruso", pt: "Russo"},
    { code: "jp", de: "Japanisch", fr: "Japonais", it: "Giapponese", en: "Japanese", es: "Japonés", pt: "Japonês"},
    { code: "cn", de: "Chinesisch", fr: "Chinois", it: "Cinese", en: "Chinese", es: "Chino", pt: "Chinês"},
  ];  

  return (
    <div 
    className="language-modal-overlay"
    onClick={onClose}
    >
      <div className="language-modal-content"
      onWheel={(e) => {
    // here im handling the horizontal scroll inline, without the use of hooks
    const strength = Math.abs(e.deltaY);
    if (e.deltaY === 0) return;

    const el = e.currentTarget;
    if (
      !(el.scrollLeft === 0 && e.deltaY < 0) &&
      !(
        el.scrollWidth -
          el.clientWidth -
          Math.round(el.scrollLeft) ===
          0 && e.deltaY > 0
      )
    ) {
      e.preventDefault();
    }
    el.scrollTo({
      left: el.scrollLeft + e.deltaY,
      // large scrolls with smooth animation behavior will lag, so switch to auto
      behavior: strength > 70 ? "auto" : "smooth",
    });
  }}>
        <ul className="language-list">
          {languages.map((lang) => (
            <li key={lang.code} className="language-item">
              <button className="language-button" onClick={() => { alert(`Language changed to: ${lang.de}`); onClose(); }}>
                <span className={`fi fi-${lang.code}`} style={{ width: 60, height: 60, borderRadius:35, marginTop:10 }} />
                <span className="language-name">{lang.de}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default LanguageSelectorModal;

//////////////////////////////////////////////////////


// import React, {useContext} from "react";
// import {UserContext} from "../../context/user.ts";

// interface LanguageSelectorModalProps {
//   onClose: () => void;  // Function to call to close the modal
// }

// const LanguageSelectorModal: React.FC<LanguageSelectorModalProps> = ({ onClose }) => {
//   // Example languages - this could be dynamically loaded or more complex based on your needs
//   const languages = [
//     { code: "de", de: "Deutsch", fr: "Allemand", it: "Tedesco", en: "German", es: "Alemán", pt: "Alemão"},
//     { code: "fr", de: "Französisch", fr: "Français", it: "Francese", en: "French", es: "Francés", pt: "Francês"},
//     { code: "it", de: "Italienisch", fr: "Italien", it: "Italiano", en: "Italian", es: "Italiano", pt: "Italiano"},
//     { code: "en", de: "Englisch", fr: "Anglais", it: "Inglese", en: "English", es: "Inglés", pt: "Inglês"},
//     { code: "pt", de: "Portugiesisch", fr: "Portugais", it: "Portoghese", en: "Portuguese", es: "Portugués", pt: "Português"},
//     { code: "ru", de: "Russisch", fr: "Russe", it: "Russo", en: "Russian", es: "Ruso", pt: "Russo"},
//     { code: "ja", de: "Japanisch", fr: "Japonais", it: "Giapponese", en: "Japanese", es: "Japonés", pt: "Japonês"},
//     { code: "zh", de: "Chinesisch", fr: "Chinois", it: "Cinese", en: "Chinese", es: "Chino", pt: "Chinês"},
//   ];

//   return (
//     <div style={{
//       position: 'fixed',
//       top: 60,
//       left: 0,
//       width: '100%',
//       height: '100%',
//       display: 'flex',
//       alignItems: 'start',
//       justifyContent: 'center',
//       backgroundColor: 'rgba(0,0,0,0.5)', // Semi-transparent background
//     }}>
//       <div style={{
//         padding: '20px',
//         backgroundColor: "#F5F3FF",
//         // borderRadius: '8px',
//         display: 'flex',
//         flexDirection: 'column',
//         alignItems: 'center',
//         width: '100%',
//         boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
//       }}>
//         <ul style={{ listStyleType: 'none', padding: 0 }}>
//           {languages.map((lang) => (
//             <li key={lang.code}>
//               <button onClick={() => { alert(`Language changed to: ${lang.de}`); onClose(); }} style={{ padding: '10px', margin: '5px', cursor: 'pointer' }}>
//                 {lang.de}
//               </button>
//             </li>
//           ))}
//         </ul>
//         <button onClick={onClose} style={{ padding: '10px', marginTop: '20px', cursor: 'pointer' }}>
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };

// export default LanguageSelectorModal;

