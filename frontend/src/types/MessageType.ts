interface Message {
  id: number;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  translatedText?: string;
  explainedWords?: string;
  arrayBuffer: ArrayBuffer;
}

export type { Message };
