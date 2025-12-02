// ============================================
// BEST-SELLER AI AGENT - TYPE DEFINITIONS
// ============================================

export enum AppMode {
  OUTLINE = 'OUTLINE',
  DRAFTS = 'DRAFTS',
  WRITING = 'WRITING',
  CURATOR = 'CURATOR',
  GHOSTWRITER = 'GHOSTWRITER',
  EDITOR = 'EDITOR',
  READING = 'READING',
  AGENT = 'AGENT' // New autonomous mode
}

// ============================================
// AGENT SYSTEM TYPES
// ============================================

export type AgentToolName = 
  | 'write_chapter'
  | 'edit_text'
  | 'research_topic'
  | 'analyze_structure'
  | 'generate_outline'
  | 'critique_text'
  | 'generate_image'
  | 'create_character'
  | 'suggest_plot'
  | 'check_consistency'
  | 'expand_scene'
  | 'compress_text'
  | 'change_tone'
  | 'add_dialogue'
  | 'save_to_memory'
  // Academic Tools
  | 'check_plagiarism'
  | 'fix_grammar'
  | 'format_abnt'
  | 'generate_references'
  | 'academic_review'
  | 'paraphrase_text';

export interface AgentTool {
  name: AgentToolName;
  description: string;
  parameters: {
    name: string;
    type: string;
    description: string;
    required: boolean;
  }[];
  execute: (params: Record<string, any>, context: AgentContext) => Promise<ToolResult>;
}

export interface ToolResult {
  success: boolean;
  output: string;
  data?: any;
  artifacts?: {
    type: 'text' | 'image' | 'diagram' | 'outline';
    content: string;
  }[];
}

export interface AgentThought {
  id: string;
  type: 'thinking' | 'planning' | 'action' | 'observation' | 'reflection';
  content: string;
  timestamp: number;
  toolCall?: {
    tool: AgentToolName;
    params: Record<string, any>;
  };
  result?: ToolResult;
}

export interface AgentPlan {
  id: string;
  goal: string;
  steps: AgentPlanStep[];
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  createdAt: number;
}

export interface AgentPlanStep {
  id: string;
  description: string;
  tool?: AgentToolName;
  params?: Record<string, any>;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  result?: string;
  dependsOn?: string[];
}

export interface AgentMemory {
  shortTerm: AgentMemoryItem[];
  longTerm: AgentMemoryItem[];
  workingContext: string;
}

export interface AgentMemoryItem {
  id: string;
  type: 'fact' | 'decision' | 'character' | 'plot_point' | 'style_note' | 'research';
  content: string;
  importance: number; // 1-10
  timestamp: number;
  tags: string[];
}

export interface AgentContext {
  projectTitle: string;
  chapters: Chapter[];
  activeChapterId: string;
  notes: string;
  memory: AgentMemory;
  currentPlan?: AgentPlan;
}

export interface AgentState {
  isRunning: boolean;
  currentGoal: string | null;
  thoughts: AgentThought[];
  plan: AgentPlan | null;
  memory: AgentMemory;
  iterationCount: number;
  maxIterations: number;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'agent' | 'system';
  content: string;
  thoughts?: AgentThought[];
  plan?: AgentPlan;
  artifacts?: {
    type: 'text' | 'image' | 'diagram' | 'outline';
    content: string;
    title?: string;
  }[];
  isStreaming?: boolean;
  timestamp: number;
}

// ============================================
// EXISTING TYPES (ENHANCED)
// ============================================

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
  imageUri?: string;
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
  metadata?: {
    wordCount?: number;
    lastEdited?: number;
    status?: 'draft' | 'review' | 'final';
    notes?: string;
  };
}

export interface ProjectState {
  title: string;
  chapters: Chapter[];
  notes: string;
  agentMemory?: AgentMemory;
}

export type StreamChunk = {
  text: string;
  groundingChunks?: Array<any>;
};

// ============================================
// AGENT EVENTS
// ============================================

export type AgentEvent = 
  | { type: 'thinking'; content: string }
  | { type: 'planning'; plan: AgentPlan }
  | { type: 'action'; tool: AgentToolName; params: Record<string, any> }
  | { type: 'observation'; result: ToolResult }
  | { type: 'reflection'; content: string }
  | { type: 'complete'; summary: string }
  | { type: 'error'; message: string }
  | { type: 'chunk'; text: string };
