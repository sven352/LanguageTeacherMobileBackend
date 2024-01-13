interface Message {
  id?: number;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  arrayBuffer: ArrayBuffer;
  isComplete: boolean;
  // isComplete?: boolean;
}

export type { Message };
