// ============================================
// BEST-SELLER AI AGENT - TOOLS
// ============================================

import { GoogleGenAI } from "@google/genai";
import { AgentTool, AgentToolName, AgentContext, ToolResult } from '../types';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });

// Helper to call Gemini for tool execution
async function callGemini(prompt: string, useSearch = false): Promise<string> {
  const config: any = { temperature: 0.7 };
  if (useSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: useSearch ? 'gemini-2.5-flash' : 'gemini-2.5-flash',
    contents: prompt,
    config
  });

  return response.text || '';
}

// ============================================
// TOOL DEFINITIONS
// ============================================

const writeChapter: AgentTool = {
  name: 'write_chapter',
  description: 'Escreve ou expande um capítulo do livro com base em instruções',
  parameters: [
    { name: 'chapterId', type: 'string', description: 'ID do capítulo', required: true },
    { name: 'instructions', type: 'string', description: 'Instruções de escrita', required: true },
    { name: 'style', type: 'string', description: 'Estilo desejado (ex: suspense, romance)', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const chapter = context.chapters.find(c => c.id === params.chapterId);
    const prompt = `
Você é um ghostwriter de best-sellers. Escreva/expanda o seguinte capítulo:

TÍTULO DO LIVRO: ${context.projectTitle}
CAPÍTULO: ${chapter?.title || 'Novo Capítulo'}
CONTEÚDO ATUAL: ${chapter?.content || 'Vazio'}
NOTAS DO AUTOR: ${context.notes}

INSTRUÇÕES: ${params.instructions}
ESTILO: ${params.style || 'Envolvente e cinematográfico'}

Escreva o texto do capítulo diretamente, sem explicações.`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Capítulo escrito com sucesso',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const editText: AgentTool = {
  name: 'edit_text',
  description: 'Edita e melhora um trecho de texto',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a ser editado', required: true },
    { name: 'editType', type: 'string', description: 'Tipo: polish, expand, compress, rewrite', required: true },
    { name: 'focus', type: 'string', description: 'Foco da edição', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const editPrompts: Record<string, string> = {
      polish: 'Refine e polir o texto, melhorando fluidez e elegância',
      expand: 'Expanda o texto com mais detalhes, descrições e profundidade',
      compress: 'Comprima o texto mantendo a essência, removendo redundâncias',
      rewrite: 'Reescreva completamente mantendo a ideia central'
    };

    const prompt = `
${editPrompts[params.editType] || 'Melhore o texto'}

FOCO: ${params.focus || 'Qualidade geral'}

TEXTO ORIGINAL:
${params.text}

Retorne apenas o texto editado.`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: `Texto editado (${params.editType})`,
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const researchTopic: AgentTool = {
  name: 'research_topic',
  description: 'Pesquisa informações sobre um tópico usando Google Search',
  parameters: [
    { name: 'topic', type: 'string', description: 'Tópico a pesquisar', required: true },
    { name: 'purpose', type: 'string', description: 'Propósito da pesquisa', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Pesquise sobre: ${params.topic}
Propósito: ${params.purpose || 'Enriquecer a narrativa do livro'}
Contexto do livro: ${context.projectTitle}

Forneça informações relevantes, fatos interessantes e detalhes que possam enriquecer a história.
Cite fontes quando possível.`;

    const text = await callGemini(prompt, true);
    return {
      success: true,
      output: `Pesquisa sobre "${params.topic}" concluída`,
      artifacts: [{ type: 'text', content: text }]
    };
  }
};


const analyzeStructure: AgentTool = {
  name: 'analyze_structure',
  description: 'Analisa a estrutura narrativa do livro',
  parameters: [
    { name: 'aspect', type: 'string', description: 'Aspecto: pacing, arcs, consistency, plot_holes', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const chaptersText = context.chapters
      .map(c => `## ${c.title}\n${c.content.substring(0, 1000)}...`)
      .join('\n\n');

    const prompt = `
Analise a estrutura narrativa deste livro:

TÍTULO: ${context.projectTitle}
CAPÍTULOS:
${chaptersText}

FOCO DA ANÁLISE: ${params.aspect || 'Análise completa'}

Forneça:
1. Pontos fortes da estrutura
2. Problemas identificados
3. Sugestões de melhoria
4. Diagrama Mermaid da estrutura (se relevante)`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Análise estrutural concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const generateOutline: AgentTool = {
  name: 'generate_outline',
  description: 'Gera um outline/esboço para o livro ou capítulo',
  parameters: [
    { name: 'scope', type: 'string', description: 'book ou chapter', required: true },
    { name: 'genre', type: 'string', description: 'Gênero do livro', required: false },
    { name: 'premise', type: 'string', description: 'Premissa ou ideia central', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Crie um outline detalhado para ${params.scope === 'book' ? 'o livro inteiro' : 'um capítulo'}:

TÍTULO: ${context.projectTitle}
GÊNERO: ${params.genre || 'A definir'}
PREMISSA: ${params.premise || context.notes || 'Baseado no conteúdo existente'}

CONTEÚDO EXISTENTE:
${context.chapters.map(c => c.title).join(', ')}

Use a estrutura de 3 atos ou Jornada do Herói.
Inclua beats principais, pontos de virada e arcos de personagem.
Formate como lista estruturada.`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Outline gerado',
      artifacts: [{ type: 'outline', content: text }]
    };
  }
};

const critiqueText: AgentTool = {
  name: 'critique_text',
  description: 'Faz uma crítica editorial rigorosa do texto',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a criticar', required: true },
    { name: 'severity', type: 'string', description: 'gentle, moderate, harsh', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const severityPrompts: Record<string, string> = {
      gentle: 'Seja construtivo e encorajador, mas aponte melhorias',
      moderate: 'Seja direto e objetivo, equilibrando críticas e elogios',
      harsh: 'Seja implacável como um editor de Nova York. Destrua clichês, aponte fraquezas sem piedade'
    };

    const prompt = `
Você é um editor literário experiente.
${severityPrompts[params.severity || 'moderate']}

TEXTO PARA ANÁLISE:
${params.text}

Analise:
1. Clichês e lugares-comuns
2. Voz passiva excessiva
3. Diálogos artificiais
4. Ritmo e pacing
5. Show vs Tell
6. Consistência de tom

Para cada problema, sugira uma correção específica.`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Crítica editorial concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const generateImage: AgentTool = {
  name: 'generate_image',
  description: 'Gera uma imagem/ilustração para uma cena',
  parameters: [
    { name: 'scene', type: 'string', description: 'Descrição da cena', required: true },
    { name: 'style', type: 'string', description: 'Estilo visual', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    try {
      const prompt = `Create a cinematic, book cover quality illustration: ${params.scene}. Style: ${params.style || 'dramatic, atmospheric'}`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] }
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return {
            success: true,
            output: 'Imagem gerada',
            artifacts: [{
              type: 'image',
              content: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`
            }]
          };
        }
      }
      throw new Error('No image generated');
    } catch (error) {
      return { success: false, output: 'Erro ao gerar imagem' };
    }
  }
};

const createCharacter: AgentTool = {
  name: 'create_character',
  description: 'Cria uma ficha detalhada de personagem',
  parameters: [
    { name: 'name', type: 'string', description: 'Nome do personagem', required: true },
    { name: 'role', type: 'string', description: 'Papel na história', required: true },
    { name: 'traits', type: 'string', description: 'Características principais', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Crie uma ficha completa de personagem:

NOME: ${params.name}
PAPEL: ${params.role}
CARACTERÍSTICAS BASE: ${params.traits || 'A desenvolver'}
CONTEXTO DO LIVRO: ${context.projectTitle}

Inclua:
- Aparência física detalhada
- Personalidade (qualidades e defeitos)
- Backstory
- Motivações e medos
- Arco de desenvolvimento
- Voz/modo de falar
- Relacionamentos potenciais
- Segredos`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: `Personagem "${params.name}" criado`,
      artifacts: [{ type: 'text', content: text }]
    };
  }
};


const suggestPlot: AgentTool = {
  name: 'suggest_plot',
  description: 'Sugere desenvolvimentos de trama e plot twists',
  parameters: [
    { name: 'currentSituation', type: 'string', description: 'Situação atual da história', required: true },
    { name: 'desiredTone', type: 'string', description: 'Tom desejado', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Sugira desenvolvimentos de trama para esta história:

LIVRO: ${context.projectTitle}
SITUAÇÃO ATUAL: ${params.currentSituation}
TOM DESEJADO: ${params.desiredTone || 'Envolvente'}

CAPÍTULOS EXISTENTES:
${context.chapters.map(c => `- ${c.title}`).join('\n')}

Forneça:
1. 3 possíveis desenvolvimentos (conservador, moderado, ousado)
2. Plot twists potenciais
3. Subtramas que poderiam enriquecer
4. Conflitos a explorar`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Sugestões de trama geradas',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const checkConsistency: AgentTool = {
  name: 'check_consistency',
  description: 'Verifica consistência de personagens, timeline e fatos',
  parameters: [
    { name: 'focus', type: 'string', description: 'characters, timeline, facts, all', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const fullText = context.chapters.map(c => `## ${c.title}\n${c.content}`).join('\n\n');
    
    const prompt = `
Analise a consistência deste manuscrito:

${fullText.substring(0, 30000)}

FOCO: ${params.focus || 'all'}

Verifique:
1. Consistência de personagens (aparência, personalidade, voz)
2. Timeline (datas, idades, sequência de eventos)
3. Fatos e detalhes (locais, objetos, informações)
4. Contradições entre capítulos

Liste cada inconsistência encontrada com:
- Localização (capítulo)
- Descrição do problema
- Sugestão de correção`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Verificação de consistência concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const expandScene: AgentTool = {
  name: 'expand_scene',
  description: 'Expande uma cena com mais detalhes sensoriais e emocionais',
  parameters: [
    { name: 'scene', type: 'string', description: 'Cena a expandir', required: true },
    { name: 'focus', type: 'string', description: 'sensory, emotional, dialogue, action', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const focusPrompts: Record<string, string> = {
      sensory: 'Adicione detalhes dos 5 sentidos: visão, audição, olfato, tato, paladar',
      emotional: 'Aprofunde as emoções dos personagens, mostre não conte',
      dialogue: 'Expanda com diálogos naturais e reveladores',
      action: 'Adicione mais ação e movimento à cena'
    };

    const prompt = `
Expanda esta cena mantendo a voz do autor:

CENA ORIGINAL:
${params.scene}

FOCO: ${focusPrompts[params.focus || 'sensory']}

Regras:
- Show, don't tell
- Mantenha o ritmo apropriado
- Use verbos fortes
- Evite advérbios desnecessários`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Cena expandida',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const compressText: AgentTool = {
  name: 'compress_text',
  description: 'Comprime texto removendo redundâncias mantendo impacto',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a comprimir', required: true },
    { name: 'targetReduction', type: 'string', description: 'Porcentagem de redução (ex: 30%)', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Comprima este texto em ${params.targetReduction || '30%'} mantendo o impacto:

TEXTO ORIGINAL:
${params.text}

Regras:
- Remova redundâncias
- Elimine palavras vazias
- Combine frases quando possível
- Mantenha a voz e tom
- Preserve momentos-chave`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Texto comprimido',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const changeTone: AgentTool = {
  name: 'change_tone',
  description: 'Altera o tom/atmosfera de um trecho',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a modificar', required: true },
    { name: 'targetTone', type: 'string', description: 'Tom desejado', required: true }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Reescreva este texto alterando o tom para: ${params.targetTone}

TEXTO ORIGINAL:
${params.text}

Mantenha os eventos e informações, mas altere:
- Escolha de palavras
- Ritmo das frases
- Atmosfera geral
- Nível de tensão`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: `Tom alterado para "${params.targetTone}"`,
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const addDialogue: AgentTool = {
  name: 'add_dialogue',
  description: 'Adiciona ou melhora diálogos em uma cena',
  parameters: [
    { name: 'scene', type: 'string', description: 'Cena para adicionar diálogo', required: true },
    { name: 'characters', type: 'string', description: 'Personagens envolvidos', required: true },
    { name: 'purpose', type: 'string', description: 'Propósito do diálogo', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Adicione diálogos naturais a esta cena:

CENA:
${params.scene}

PERSONAGENS: ${params.characters}
PROPÓSITO: ${params.purpose || 'Revelar personagem e avançar trama'}

Regras para diálogos:
- Cada personagem deve ter voz única
- Evite exposição forçada ("As you know, Bob...")
- Use subtexto
- Inclua beats de ação entre falas
- Diálogos devem fazer múltiplas coisas ao mesmo tempo`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Diálogos adicionados',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const saveToMemory: AgentTool = {
  name: 'save_to_memory',
  description: 'Salva informação importante na memória do agente',
  parameters: [
    { name: 'content', type: 'string', description: 'Conteúdo a salvar', required: true },
    { name: 'type', type: 'string', description: 'fact, decision, character, plot_point, style_note', required: true },
    { name: 'importance', type: 'number', description: 'Importância 1-10', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    return {
      success: true,
      output: `Salvo na memória: [${params.type}] ${params.content.substring(0, 50)}...`,
      data: {
        type: params.type,
        content: params.content,
        importance: params.importance || 5
      }
    };
  }
};

// ============================================
// ACADEMIC TOOLS - CURADORIA ACADÊMICA
// ============================================

const checkPlagiarism: AgentTool = {
  name: 'check_plagiarism',
  description: 'Verifica plágio no texto, identificando trechos suspeitos e sugerindo paráfrases',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a verificar', required: true },
    { name: 'strictness', type: 'string', description: 'low, medium, high', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Você é um especialista em detecção de plágio acadêmico. Analise o texto abaixo com rigor ${params.strictness || 'medium'}.

TEXTO PARA ANÁLISE:
${params.text}

TAREFAS:
1. IDENTIFICAÇÃO DE PLÁGIO:
   - Identifique frases ou parágrafos que parecem copiados ou muito similares a fontes conhecidas
   - Marque trechos com linguagem muito técnica/formal que parecem citações não referenciadas
   - Identifique padrões de escrita inconsistentes (mudanças bruscas de estilo)

2. ANÁLISE DE ORIGINALIDADE:
   - Avalie a originalidade geral do texto (0-100%)
   - Liste trechos suspeitos com explicação

3. SUGESTÕES DE PARÁFRASE:
   - Para cada trecho suspeito, sugira uma versão parafraseada original
   - Mantenha o significado mas altere a estrutura e vocabulário

4. RECOMENDAÇÕES:
   - Indique onde adicionar citações
   - Sugira como tornar o texto mais original

Formato de resposta:
📊 SCORE DE ORIGINALIDADE: X%

🚨 TRECHOS SUSPEITOS:
[Lista numerada com trechos e explicações]

✍️ PARÁFRASES SUGERIDAS:
[Para cada trecho suspeito, versão reescrita]

📝 RECOMENDAÇÕES:
[Lista de ações para melhorar originalidade]`;

    const text = await callGemini(prompt, true);
    return {
      success: true,
      output: 'Verificação de plágio concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const fixGrammar: AgentTool = {
  name: 'fix_grammar',
  description: 'Corrige erros gramaticais, ortográficos e de pontuação em português',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a corrigir', required: true },
    { name: 'style', type: 'string', description: 'formal, academic, casual', required: false },
    { name: 'showChanges', type: 'boolean', description: 'Mostrar alterações feitas', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const styleGuide: Record<string, string> = {
      formal: 'Use linguagem formal, evite contrações e gírias',
      academic: 'Use linguagem acadêmica rigorosa, terceira pessoa, voz passiva quando apropriado',
      casual: 'Mantenha tom conversacional mas corrija erros'
    };

    const prompt = `
Você é um revisor gramatical especialista em português brasileiro. 
ESTILO: ${styleGuide[params.style || 'academic']}

TEXTO ORIGINAL:
${params.text}

TAREFAS:
1. CORREÇÕES GRAMATICAIS:
   - Concordância verbal e nominal
   - Regência verbal e nominal
   - Uso correto de crase
   - Pontuação adequada
   - Ortografia (incluindo novo acordo ortográfico)

2. MELHORIAS DE ESTILO:
   - Elimine redundâncias ("subir para cima", "elo de ligação")
   - Corrija pleonasmos
   - Melhore a coesão textual
   - Ajuste conectivos

3. CLAREZA:
   - Reescreva frases confusas
   - Elimine ambiguidades
   - Melhore a fluidez

${params.showChanges ? `
4. LISTA DE ALTERAÇÕES:
   - Liste cada correção feita com explicação` : ''}

RESPOSTA:
Primeiro, forneça o TEXTO CORRIGIDO completo.
${params.showChanges ? 'Depois, liste as ALTERAÇÕES FEITAS com explicações.' : ''}`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Correção gramatical concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const formatABNT: AgentTool = {
  name: 'format_abnt',
  description: 'Formata texto e referências segundo normas ABNT (NBR 6023, NBR 10520, NBR 14724)',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a formatar', required: true },
    { name: 'documentType', type: 'string', description: 'article, thesis, book_chapter, monograph', required: false },
    { name: 'includeStructure', type: 'boolean', description: 'Incluir sugestão de estrutura', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const docTypes: Record<string, string> = {
      article: 'Artigo científico (NBR 6022)',
      thesis: 'Tese/Dissertação (NBR 14724)',
      book_chapter: 'Capítulo de livro',
      monograph: 'Monografia/TCC (NBR 14724)'
    };

    const prompt = `
Você é um especialista em normas ABNT para trabalhos acadêmicos.
TIPO DE DOCUMENTO: ${docTypes[params.documentType || 'article']}

TEXTO ORIGINAL:
${params.text}

TAREFAS DE FORMATAÇÃO ABNT:

1. CITAÇÕES (NBR 10520:2002):
   - Converta citações para formato ABNT
   - Citações diretas curtas (até 3 linhas): entre aspas, no corpo do texto
   - Citações diretas longas (mais de 3 linhas): recuo de 4cm, fonte menor, sem aspas
   - Citações indiretas: paráfrase com (AUTOR, ano)
   - Use sistema autor-data: (SOBRENOME, ano, p. X)

2. REFERÊNCIAS (NBR 6023:2018):
   - Identifique todas as fontes citadas
   - Formate cada referência segundo ABNT
   - Livro: SOBRENOME, Nome. Título: subtítulo. Edição. Local: Editora, ano.
   - Artigo: SOBRENOME, Nome. Título do artigo. Nome da Revista, v. X, n. X, p. X-X, ano.
   - Site: AUTOR. Título. Disponível em: URL. Acesso em: dia mês. ano.

3. ESTRUTURA DO TEXTO:
   - Parágrafos com recuo de 1,25cm
   - Espaçamento 1,5 entre linhas
   - Títulos em negrito, numerados
   - Subtítulos conforme hierarquia

${params.includeStructure ? `
4. ESTRUTURA DO DOCUMENTO:
   - Elementos pré-textuais necessários
   - Elementos textuais (introdução, desenvolvimento, conclusão)
   - Elementos pós-textuais (referências, apêndices, anexos)` : ''}

RESPOSTA:
📄 TEXTO FORMATADO ABNT:
[Texto com formatação ABNT aplicada]

📚 REFERÊNCIAS (ABNT NBR 6023):
[Lista de referências formatadas]

${params.includeStructure ? `
📋 ESTRUTURA SUGERIDA:
[Estrutura do documento conforme tipo]` : ''}

⚠️ OBSERVAÇÕES:
[Alertas sobre citações sem fonte, formatação incompleta, etc.]`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Formatação ABNT aplicada',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const generateReferences: AgentTool = {
  name: 'generate_references',
  description: 'Gera referências bibliográficas formatadas em ABNT a partir de informações',
  parameters: [
    { name: 'sources', type: 'string', description: 'Lista de fontes (títulos, autores, URLs)', required: true },
    { name: 'format', type: 'string', description: 'abnt, apa, vancouver', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Você é um bibliotecário especialista em referências bibliográficas.
FORMATO: ${params.format?.toUpperCase() || 'ABNT'} (NBR 6023:2018)

FONTES INFORMADAS:
${params.sources}

TAREFAS:
1. Para cada fonte, identifique o tipo (livro, artigo, site, etc.)
2. Pesquise informações complementares se necessário (editora, ano, volume)
3. Formate corretamente segundo ${params.format?.toUpperCase() || 'ABNT'}

MODELOS ABNT:

📖 LIVRO:
SOBRENOME, Nome. Título: subtítulo. Edição. Local: Editora, ano. Páginas.

📰 ARTIGO DE PERIÓDICO:
SOBRENOME, Nome. Título do artigo. Nome do Periódico, Local, v. X, n. X, p. XX-XX, mês ano.

🌐 DOCUMENTO ELETRÔNICO:
AUTOR. Título. Local, ano. Disponível em: URL. Acesso em: dia mês. ano.

📑 CAPÍTULO DE LIVRO:
SOBRENOME, Nome do autor do capítulo. Título do capítulo. In: SOBRENOME, Nome do org. Título do livro. Local: Editora, ano. p. XX-XX.

🎓 TESE/DISSERTAÇÃO:
SOBRENOME, Nome. Título. Ano. Tipo (Grau) - Instituição, Local, ano.

RESPOSTA:
Liste todas as referências formatadas em ordem alfabética, prontas para uso.`;

    const text = await callGemini(prompt, true);
    return {
      success: true,
      output: 'Referências geradas',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const academicReview: AgentTool = {
  name: 'academic_review',
  description: 'Revisão completa de trabalho acadêmico (estrutura, argumentação, metodologia)',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto acadêmico a revisar', required: true },
    { name: 'type', type: 'string', description: 'article, thesis, abstract, introduction', required: false },
    { name: 'field', type: 'string', description: 'Área do conhecimento', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const prompt = `
Você é um revisor acadêmico sênior com experiência em publicações científicas.
TIPO: ${params.type || 'article'}
ÁREA: ${params.field || 'Geral'}

TEXTO PARA REVISÃO:
${params.text}

ANÁLISE COMPLETA:

1. 📐 ESTRUTURA:
   - O texto segue a estrutura adequada para ${params.type || 'artigo'}?
   - Há introdução, desenvolvimento e conclusão claros?
   - A progressão lógica está adequada?

2. 🎯 ARGUMENTAÇÃO:
   - Os argumentos são sólidos e bem fundamentados?
   - Há falácias lógicas?
   - As evidências suportam as conclusões?

3. 📊 METODOLOGIA (se aplicável):
   - A metodologia está clara?
   - É adequada aos objetivos?
   - Há limitações não mencionadas?

4. 📝 LINGUAGEM ACADÊMICA:
   - O registro é adequado?
   - Há uso correto de termos técnicos?
   - A impessoalidade é mantida?

5. 📚 CITAÇÕES E REFERÊNCIAS:
   - As citações estão adequadas?
   - Há afirmações sem fundamentação?
   - As fontes são confiáveis e atuais?

6. ✅ CHECKLIST DE QUALIDADE:
   - [ ] Título adequado
   - [ ] Resumo/Abstract completo
   - [ ] Palavras-chave relevantes
   - [ ] Objetivos claros
   - [ ] Conclusões coerentes

RESPOSTA:
Forneça análise detalhada com:
- Score geral (0-10)
- Pontos fortes
- Pontos a melhorar (com sugestões específicas)
- Prioridades de revisão`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Revisão acadêmica concluída',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

const paraphraseText: AgentTool = {
  name: 'paraphrase_text',
  description: 'Parafraseia texto mantendo o significado mas alterando estrutura (anti-plágio)',
  parameters: [
    { name: 'text', type: 'string', description: 'Texto a parafrasear', required: true },
    { name: 'intensity', type: 'string', description: 'light, moderate, heavy', required: false },
    { name: 'keepTechnicalTerms', type: 'boolean', description: 'Manter termos técnicos', required: false }
  ],
  execute: async (params, context): Promise<ToolResult> => {
    const intensityGuide: Record<string, string> = {
      light: 'Altere apenas estrutura das frases, mantendo vocabulário similar',
      moderate: 'Altere estrutura e substitua palavras por sinônimos, mantendo termos-chave',
      heavy: 'Reescreva completamente com suas próprias palavras, mantendo apenas o significado central'
    };

    const prompt = `
Você é um especialista em paráfrase acadêmica. Sua tarefa é reescrever o texto de forma original.

INTENSIDADE: ${intensityGuide[params.intensity || 'moderate']}
${params.keepTechnicalTerms ? 'MANTER termos técnicos e científicos inalterados.' : ''}

TEXTO ORIGINAL:
${params.text}

REGRAS DE PARÁFRASE:
1. NUNCA copie mais de 3 palavras consecutivas do original
2. Altere a estrutura das frases (ativa/passiva, ordem dos elementos)
3. Use sinônimos apropriados ao contexto acadêmico
4. Mantenha o significado e a precisão das informações
5. Preserve dados numéricos e citações diretas (entre aspas)
6. O texto resultante deve ser 100% original em estrutura

RESPOSTA:
📝 TEXTO PARAFRASEADO:
[Versão completamente reescrita]

🔄 PRINCIPAIS ALTERAÇÕES:
[Lista das técnicas de paráfrase utilizadas]

✅ VERIFICAÇÃO:
- Significado preservado: Sim/Não
- Originalidade estimada: X%`;

    const text = await callGemini(prompt);
    return {
      success: true,
      output: 'Texto parafraseado',
      artifacts: [{ type: 'text', content: text }]
    };
  }
};

// ============================================
// EXPORT ALL TOOLS
// ============================================

export const agentTools: Record<AgentToolName, AgentTool> = {
  write_chapter: writeChapter,
  edit_text: editText,
  research_topic: researchTopic,
  analyze_structure: analyzeStructure,
  generate_outline: generateOutline,
  critique_text: critiqueText,
  generate_image: generateImage,
  create_character: createCharacter,
  suggest_plot: suggestPlot,
  check_consistency: checkConsistency,
  expand_scene: expandScene,
  compress_text: compressText,
  change_tone: changeTone,
  add_dialogue: addDialogue,
  save_to_memory: saveToMemory,
  // Academic Tools
  check_plagiarism: checkPlagiarism,
  fix_grammar: fixGrammar,
  format_abnt: formatABNT,
  generate_references: generateReferences,
  academic_review: academicReview,
  paraphrase_text: paraphraseText
};
