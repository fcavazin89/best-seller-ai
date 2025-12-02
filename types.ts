
export enum AppMode {
  OUTLINE = 'OUTLINE', // Planning and structuring
  DRAFTS = 'DRAFTS', // Organizing existing raw content
  WRITING = 'WRITING', // Just the editor
  CURATOR = 'CURATOR', // Research mode with Search
  GHOSTWRITER = 'GHOSTWRITER', // Creative writing assistance
  EDITOR = 'EDITOR', // Critical review
  READING = 'READING' // Immersive reading mode
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
  imageUri?: string; // Base64 or URL for generated images
  groundingSources?: Array<{
    uri: string;
    title: string;
  }>;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  order: number;
}

export interface ProjectState {
  title: string;
  chapters: Chapter[];
  notes: string;
}

export type StreamChunk = {
    text: string;
    groundingChunks?: Array<any>;
};
