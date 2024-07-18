import React, {useContext} from "react";
import "./LanguageSelectorModal.css";
import {AppSettingsContext, Languages} from "../../context/settings.ts";


interface LanguageSelectorModalProps {
  onClose: () => void;  // Function to call to close the modal
}

const LanguageSelectorModal: React.FC<LanguageSelectorModalProps> = ({ onClose}) => {
  const {uiLanguage, studyLanguage, setStudyLanguage} = useContext(AppSettingsContext);
    const languages = [
    { code: Languages.de, de: "Deutsch", fr: "Allemand", it: "Tedesco", us: "German", es: "Alemán", pt: "Alemão"},
    { code: Languages.fr, de: "Französisch", fr: "Français", it: "Francese", us: "French", es: "Francés", pt: "Francês"},
    { code: Languages.it, de: "Italienisch", fr: "Italien", it: "Italiano", us: "Italian", es: "Italiano", pt: "Italiano"},
    { code: Languages.us, de: "Englisch", fr: "Anglais", it: "Inglese", us: "English", es: "Inglés", pt: "Inglês"},
    { code: Languages.es, de: "Spanisch", fr: "Espagnol", it: "Spagnolo", us: "Spanish", es: "Español", pt: "Espanhol"},
    { code: Languages.pt, de: "Portugiesisch", fr: "Portugais", it: "Portoghese", us: "Portuguese", es: "Portugués", pt: "Português"},
    { code: Languages.ru, de: "Russisch", fr: "Russe", it: "Russo", us: "Russian", es: "Ruso", pt: "Russo"},
    { code: Languages.jp, de: "Japanisch", fr: "Japonais", it: "Giapponese", en: "Japanese", es: "Japonés", pt: "Japonês"},
    { code: Languages.cn, de: "Chinesisch", fr: "Chinois", it: "Cinese", us: "Chinese", es: "Chino", pt: "Chinês"},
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
            (lang.code === studyLanguage || lang.code === uiLanguage) ? null : (
              <li key={lang.code} className={`language-item ${studyLanguage === lang.code ? 'selected' : ''}`}>
                <button className="language-button" onClick={(e) => { e.stopPropagation(); setStudyLanguage(lang.code); onClose(); }}>
                  <span className={`fi fi-${lang.code}`} style={{ width: 60, height: 60, borderRadius:35, marginTop:10 }} />
                  <span className="language-name">{lang[uiLanguage as keyof typeof lang]}</span>
                </button>
              </li>
            )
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

