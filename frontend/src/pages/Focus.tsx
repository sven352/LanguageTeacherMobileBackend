import React, {useCallback} from "react";
import { useNavigate } from "react-router-dom";
import OptionMenu from "../components/OptionMenu";

const Focus: React.FC<{}> = () => {
  const navigate = useNavigate();

  const items = ["WORTSCHATZ", "GRAMMATIK", "SPRECHEN", "SCHREIBEN", "LESEN", "HÖREN", "KULTUR", 
  "LANDKARTE", "SPIELE", "QUIZ", "GRUPPE", "SPIELE", "QUIZ", "GRUPPE"];

  const content = useCallback(() => {
    return (
      <div className="menu-options-container">
        {items.map((item, index) => (
          <div
            key={item + index}
            onClick={() => navigate("/" + item.toLowerCase())}
            className="menu-item"
          >
            {item}
          </div>
        ))}
      </div>
    );
  }, [items, navigate]);

  return (
    <OptionMenu title="WORTSCHATZ" content={content()} />
  );
};

export default Focus;


      // <div className= "options-container">
      //   <div
      //     onClick={() => navigate("/vocabulary")}
      //     className="menu-item"
      //   >
      //     WORTSCHATZ
      //   </div>
      //   <div
      //     onClick={() => navigate("/grammarly")}
      //     className="menu-item"
      //   >
      //     GRAMMATIK
      //   </div>
      //   <div
      //     onClick={() => navigate("/speaking")}
      //     className="menu-item"
      //   >
      //     SPRECHEN
      //   </div>
        // </div>
