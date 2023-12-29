interface Message {
  id?: number;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  // isComplete?: boolean;
}

export type { Message };
