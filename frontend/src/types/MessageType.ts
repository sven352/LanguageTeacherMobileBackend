// import { ObjectId } from "BSON";
interface Message {
  // messageId: number;
  messageId: string;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  translatedText?: string;
  explainedWords?: string[];
  wordExplanations?: string[];
  arrayBuffer: ArrayBuffer;
}

export type { Message };
