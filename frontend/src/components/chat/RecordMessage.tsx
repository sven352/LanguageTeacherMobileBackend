import { useEffect } from "react";
import { useReactMediaRecorder } from "react-media-recorder";

type Props = {
  handleStopRecording: (blobUrl: string) => void;
};

const RecordMessage = ({ handleStopRecording }: Props) => {
  const {
    status,
    startRecording: startRecord,
    stopRecording: stopRecord,
    mediaBlobUrl,
  } = useReactMediaRecorder({ 
    audio: true,
    onStop: (blobUrl) => handleStopRecording(blobUrl),
  });

  const startRecording = () => {
    return startRecord();
  }
  const stopRecording = () => {
    return stopRecord();
  }

  
  return (
    <div className="flex flex-row items-center justify-center align-middle self-stretch">
      {status === "recording" ? (
        <button  
          onClick={stopRecording}
          className="stop-recording-button">
          <div className="stop-recording-square animate-pulse">
          </div>
        </button>
      ) : (
        <button
          onClick={startRecording}
          className="start-recording-button">
          <div className="start-recording-circle">
          </div>
        </button>
      )}
    </div>
  );
};

export default RecordMessage;
