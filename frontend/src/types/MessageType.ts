interface Message {
  id?: number;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  blob: Blob | null;
  isComplete: boolean;
  // isComplete?: boolean;
}

export type { Message };
