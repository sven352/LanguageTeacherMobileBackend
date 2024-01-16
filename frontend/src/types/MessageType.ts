interface Message {
  id?: number;
  sender: "user" | "bot";
  blobUrl: string;
  text?: string;
  arrayBuffer: ArrayBuffer;
}

export type { Message };
