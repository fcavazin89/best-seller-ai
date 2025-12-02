// ============================================
// BEST-SELLER AI AGENT - CORE SERVICE
// ============================================

import { GoogleGenAI, Chat } from "@google/genai";
import {
  AgentState,
  AgentContext,
  AgentThought,
  AgentPlan,
  AgentPlanStep,
  AgentTool,
  AgentToolName,
  AgentEvent,
  AgentMemory,
  AgentMemoryItem,
  ToolResult,
  Chapter
} from '../types';
import { agentTools } from './agentTools';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });

const AGENT_SYSTEM_PROMPT = `Você é um Agente de IA Autônomo especializado em criação de best-sellers E curadoria acadêmica.

CAPACIDADES:
- Planejar e executar tarefas complexas de escrita criativa e acadêmica
- Usar ferramentas para pesquisar, escrever, editar e analisar
- CURADORIA ACADÊMICA: verificar plágio, corrigir gramática, formatar ABNT
- Manter memória de decisões e contexto do projeto
- Trabalhar de forma autônoma até completar o objetivo

MODO ACADÊMICO:
Quando o usuário mencionar "artigo", "tese", "TCC", "monografia", "acadêmico", "ABNT", "plágio", "referências" ou "científico", ative o modo acadêmico e use as ferramentas apropriadas:
- check_plagiarism: Verificar originalidade e detectar plágio
- fix_grammar: Corrigir erros gramaticais (português formal/acadêmico)
- format_abnt: Formatar segundo normas ABNT (NBR 6023, 10520, 14724)
- generate_references: Gerar referências bibliográficas formatadas
- academic_review: Revisão completa de trabalho acadêmico
- paraphrase_text: Parafrasear para evitar plágio

FORMATO DE RESPOSTA (JSON ESTRITO):
{
  "thought": "Seu raciocínio interno sobre a situação atual",
  "plan": {
    "goal": "Objetivo principal",
    "steps": [
      {"description": "Passo 1", "tool": "nome_ferramenta", "params": {...}},
      {"description": "Passo 2", "tool": "nome_ferramenta", "params": {...}}
    ]
  },
  "action": {
    "tool": "nome_da_ferramenta",
    "params": {"param1": "valor1"}
  },
  "reflection": "Reflexão sobre o resultado (após observação)",
  "isComplete": false,
  "finalResponse": "Resposta final ao usuário (quando isComplete=true)"
}

FERRAMENTAS DISPONÍVEIS:
${Object.values(agentTools).map(t => `- ${t.name}: ${t.description}`).join('\n')}

REGRAS:
1. SEMPRE responda em JSON válido
2. Pense antes de agir (thought)
3. Crie um plano para tarefas complexas
4. Execute uma ação por vez
5. Reflita sobre resultados
6. Marque isComplete=true quando terminar
7. Seja proativo e criativo
8. Mantenha consistência com o projeto
9. Para trabalhos acadêmicos, SEMPRE verifique plágio e gramática
10. Formate em ABNT quando solicitado ou quando for trabalho acadêmico brasileiro`;

export class BestSellerAgent {
  private chat: Chat | null = null;
  private state: AgentState;
  private context: AgentContext;
  private eventCallback: ((event: AgentEvent) => void) | null = null;

  constructor(context: AgentContext) {
    this.context = context;
    this.state = {
      isRunning: false,
      currentGoal: null,
      thoughts: [],
      plan: null,
      memory: context.memory || this.initializeMemory(),
      iterationCount: 0,
      maxIterations: 10
    };
  }

  private initializeMemory(): AgentMemory {
    return {
      shortTerm: [],
      longTerm: [],
      workingContext: ''
    };
  }

  public onEvent(callback: (event: AgentEvent) => void) {
    this.eventCallback = callback;
  }

  private emit(event: AgentEvent) {
    this.eventCallback?.(event);
  }

  private initChat() {
    this.chat = ai.chats.create({
      model: 'gemini-2.5-flash',
      config: {
        systemInstruction: AGENT_SYSTEM_PROMPT,
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    });
  }


  private buildContextMessage(): string {
    const activeChapter = this.context.chapters.find(c => c.id === this.context.activeChapterId);
    const chaptersSummary = this.context.chapters
      .map(c => `- ${c.title} (${c.content.length} chars)`)
      .join('\n');

    const recentMemory = this.state.memory.shortTerm
      .slice(-5)
      .map(m => `[${m.type}] ${m.content}`)
      .join('\n');

    return `
CONTEXTO DO PROJETO:
Título: ${this.context.projectTitle}
Capítulos: 
${chaptersSummary}

CAPÍTULO ATIVO: ${activeChapter?.title || 'Nenhum'}
Conteúdo atual (primeiros 2000 chars):
${activeChapter?.content.substring(0, 2000) || 'Vazio'}

NOTAS DO AUTOR:
${this.context.notes.substring(0, 1000) || 'Nenhuma'}

MEMÓRIA RECENTE:
${recentMemory || 'Nenhuma'}

PLANO ATUAL:
${this.state.plan ? JSON.stringify(this.state.plan, null, 2) : 'Nenhum'}
`;
  }

  public async run(userGoal: string): Promise<void> {
    if (this.state.isRunning) {
      throw new Error('Agent is already running');
    }

    this.state.isRunning = true;
    this.state.currentGoal = userGoal;
    this.state.iterationCount = 0;
    this.initChat();

    try {
      // Initial message with context
      const contextMessage = this.buildContextMessage();
      const initialPrompt = `${contextMessage}\n\nOBJETIVO DO USUÁRIO: ${userGoal}\n\nAnalise o contexto e comece a trabalhar no objetivo.`;

      while (this.state.isRunning && this.state.iterationCount < this.state.maxIterations) {
        this.state.iterationCount++;
        
        const prompt = this.state.iterationCount === 1 
          ? initialPrompt 
          : this.buildIterationPrompt();

        const response = await this.chat!.sendMessage({ message: prompt });
        const responseText = response.text || '';

        try {
          const parsed = JSON.parse(responseText);
          await this.processAgentResponse(parsed);

          if (parsed.isComplete) {
            this.emit({ type: 'complete', summary: parsed.finalResponse || 'Tarefa concluída!' });
            break;
          }
        } catch (parseError) {
          // If JSON parsing fails, treat as text response
          this.emit({ type: 'chunk', text: responseText });
        }
      }

      if (this.state.iterationCount >= this.state.maxIterations) {
        this.emit({ type: 'error', message: 'Limite de iterações atingido. Tarefa pausada.' });
      }
    } catch (error: any) {
      this.emit({ type: 'error', message: error.message || 'Erro no agente' });
    } finally {
      this.state.isRunning = false;
    }
  }

  private buildIterationPrompt(): string {
    const lastThought = this.state.thoughts[this.state.thoughts.length - 1];
    
    if (lastThought?.type === 'action' && lastThought.result) {
      return `OBSERVAÇÃO DO RESULTADO DA AÇÃO ANTERIOR:
Ferramenta: ${lastThought.toolCall?.tool}
Sucesso: ${lastThought.result.success}
Output: ${lastThought.result.output}
${lastThought.result.artifacts ? `Artefatos: ${lastThought.result.artifacts.length} gerados` : ''}

Continue trabalhando no objetivo. Reflita sobre o resultado e decida o próximo passo.`;
    }

    return 'Continue trabalhando no objetivo atual.';
  }

  private async processAgentResponse(response: any): Promise<void> {
    // Process thought
    if (response.thought) {
      const thought: AgentThought = {
        id: Date.now().toString(),
        type: 'thinking',
        content: response.thought,
        timestamp: Date.now()
      };
      this.state.thoughts.push(thought);
      this.emit({ type: 'thinking', content: response.thought });
    }

    // Process plan
    if (response.plan && !this.state.plan) {
      const plan: AgentPlan = {
        id: Date.now().toString(),
        goal: response.plan.goal,
        steps: response.plan.steps.map((s: any, i: number) => ({
          id: `step-${i}`,
          description: s.description,
          tool: s.tool,
          params: s.params,
          status: 'pending'
        })),
        status: 'in_progress',
        createdAt: Date.now()
      };
      this.state.plan = plan;
      this.emit({ type: 'planning', plan });
    }

    // Process action
    if (response.action) {
      const { tool, params } = response.action;
      this.emit({ type: 'action', tool, params });

      const result = await this.executeTool(tool, params);
      
      const actionThought: AgentThought = {
        id: Date.now().toString(),
        type: 'action',
        content: `Executando ${tool}`,
        timestamp: Date.now(),
        toolCall: { tool, params },
        result
      };
      this.state.thoughts.push(actionThought);
      this.emit({ type: 'observation', result });

      // Update plan step status
      if (this.state.plan) {
        const currentStep = this.state.plan.steps.find(s => s.status === 'pending');
        if (currentStep) {
          currentStep.status = result.success ? 'completed' : 'pending';
          currentStep.result = result.output;
        }
      }
    }

    // Process reflection
    if (response.reflection) {
      const reflection: AgentThought = {
        id: Date.now().toString(),
        type: 'reflection',
        content: response.reflection,
        timestamp: Date.now()
      };
      this.state.thoughts.push(reflection);
      this.emit({ type: 'reflection', content: response.reflection });
    }
  }


  private async executeTool(toolName: AgentToolName, params: Record<string, any>): Promise<ToolResult> {
    const tool = agentTools[toolName];
    
    if (!tool) {
      return {
        success: false,
        output: `Ferramenta "${toolName}" não encontrada`
      };
    }

    try {
      return await tool.execute(params, this.context);
    } catch (error: any) {
      return {
        success: false,
        output: `Erro ao executar ${toolName}: ${error.message}`
      };
    }
  }

  public stop() {
    this.state.isRunning = false;
  }

  public getState(): AgentState {
    return { ...this.state };
  }

  public updateContext(updates: Partial<AgentContext>) {
    this.context = { ...this.context, ...updates };
  }

  public addToMemory(item: Omit<AgentMemoryItem, 'id' | 'timestamp'>) {
    const memoryItem: AgentMemoryItem = {
      ...item,
      id: Date.now().toString(),
      timestamp: Date.now()
    };

    if (item.importance >= 7) {
      this.state.memory.longTerm.push(memoryItem);
    } else {
      this.state.memory.shortTerm.push(memoryItem);
      // Keep short-term memory limited
      if (this.state.memory.shortTerm.length > 20) {
        this.state.memory.shortTerm.shift();
      }
    }
  }

  public getMemory(): AgentMemory {
    return this.state.memory;
  }
}

// ============================================
// STREAMING AGENT (for real-time UI updates)
// ============================================

export async function* runAgentStream(
  context: AgentContext,
  userGoal: string
): AsyncGenerator<AgentEvent> {
  const agent = new BestSellerAgent(context);
  const events: AgentEvent[] = [];
  let resolveNext: ((value: AgentEvent) => void) | null = null;

  agent.onEvent((event) => {
    if (resolveNext) {
      resolveNext(event);
      resolveNext = null;
    } else {
      events.push(event);
    }
  });

  // Start agent in background
  const runPromise = agent.run(userGoal).catch(err => {
    events.push({ type: 'error', message: err.message });
  });

  // Yield events as they come
  while (true) {
    if (events.length > 0) {
      const event = events.shift()!;
      yield event;
      if (event.type === 'complete' || event.type === 'error') {
        break;
      }
    } else {
      // Wait for next event
      const event = await new Promise<AgentEvent>((resolve) => {
        resolveNext = resolve;
        // Timeout to check if agent finished
        setTimeout(() => {
          if (resolveNext) {
            resolveNext({ type: 'complete', summary: 'Agente finalizado' });
          }
        }, 30000);
      });
      yield event;
      if (event.type === 'complete' || event.type === 'error') {
        break;
      }
    }
  }

  await runPromise;
}
