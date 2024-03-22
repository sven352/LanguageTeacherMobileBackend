import React from "react";

interface AudioPlayerProps {
  blobUrl: string;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ blobUrl }) => {
  return blobUrl ? (
    <audio controls preload="auto" src={blobUrl} className="appearance-none" />
  ) : null;
};

export default AudioPlayer;
