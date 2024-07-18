import React, { useEffect, useRef, useState } from "react";
import "./Chat.css";
// import "./AudioPlayer.css";
// import AudioPlayer from 'react-h5-audio-player';

interface AudioPlayerProps {
  blobUrl: string;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ blobUrl }) => {

  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    const slider = sliderRef.current;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => { setIsPlaying(false); if (audioRef.current) audioRef.current.currentTime = 0; }
    const handleEnded = () => setIsPlaying(false);

    // const updateSlider = () => {
    //   if (audio && slider) {
    //     slider.value = ((audio.currentTime / audio.duration) * 100).toString();
    //   }
    // };
    // const resetSlider = () => {
    //   if (slider) {
    //     slider.value = "0";
    //   }
    // };

    if (audio) {
      // audio.addEventListener("timeupdate", updateSlider);
      audio.addEventListener("play", handlePlay);
      audio.addEventListener("pause", handlePause);
      audio.addEventListener("ended", handleEnded);
      // audio.addEventListener("ended", resetSlider);
    }

    return () => {
      if (audio) {
        // audio.removeEventListener("timeupdate", updateSlider);
        audio.removeEventListener("play", handlePlay);
        audio.removeEventListener("pause", handlePause);
        audio.removeEventListener("ended", handleEnded);
        // audio.addEventListener("ended", resetSlider);
      }
    };
  }, []);
  return blobUrl ? (
    <div>
      <audio ref={audioRef} preload="auto" src={blobUrl} />
      <div className="flex item-center">
        {isPlaying ? (
          <button onClick={() => audioRef.current?.pause()}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              fill="currentColor"
              viewBox="0 0 16 16"
              style={{color: "rgba(133, 133, 133, 1)", padding: "4px"}}
            >
              <path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5m5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5" />
            </svg>
          </button>
        ) : (
          <button onClick={() => {
            audioRef.current?.play()}
          }>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              fill="currentColor"
              viewBox="0 0 16 16"
              style={{color: "rgba(133, 133, 133, 1)", padding: "4px"}}
            >
              <path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393" />
            </svg>
          </button>
        )}
        {/* <input
          type="range"
          ref={sliderRef}
          min="0"
          max="100"
          step="1"
          // style={{ width: "75px", height: "8px"}}
          onChange={() => {
            const audio = audioRef.current;
            const slider = sliderRef.current;
            if (audio && slider) {
              audio.currentTime =
                (parseInt(slider.value) * audio.duration) / 100;
            }
          }}
        /> */}
      </div>
    </div>
  ) : null;
};

export default AudioPlayer;