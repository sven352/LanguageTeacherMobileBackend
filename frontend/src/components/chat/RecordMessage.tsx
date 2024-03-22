import { ReactMediaRecorder } from "react-media-recorder";
import RecordIcon from "./RecordIcon";

type Props = {
  handleStopRecording: any;
};

const RecordMessage = ({ handleStopRecording }: Props) => {
  return (
    <ReactMediaRecorder
      audio
      onStop={handleStopRecording}
      render={({ status, startRecording, stopRecording }) => (
        <div className="flex-col item-center">
          <button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            className="bg-white p-4 rounded-full">
            <RecordIcon
              classText={
                status == "recording"
                  ? "animate-pulse text-red-500"
                  : "text-sky-500"
              }
            />
          </button>
          <p className="mt-2 text-white font-light">{status}</p>
        </div>
      )}
    />
  );
};

export default RecordMessage;
