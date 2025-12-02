import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import AssistantPanel from './components/AssistantPanel';
import AgentPanel from './components/AgentPanel';
import EditorArea from './components/EditorArea';
import { AppMode, ChatMessage, Chapter, AgentContext, AgentMemory } from './types';
import { createChatSession, sendMessageStream, generateImage } from './services/geminiService';
import { Chat } from '@google/genai';
import { CheckCircle2 } from 'lucide-react';

const STORAGE_KEY = 'BSA_PROJECT_DATA_V3';

function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.GHOSTWRITER); // Default to Ghostwriter mode
  const [projectTitle, setProjectTitle] = useState('Meu Best-Seller');
  
  const [chapters, setChapters] = useState<Chapter[]>([
    { id: '1', title: 'Capítulo 1: O Início', content: '', order: 0 }
  ]);
  const [activeChapterId, setActiveChapterId] = useState<string>('1');
  
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'content' | 'notes'>('content');
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{show: boolean, message: string}>({ show: false, message: '' });
  
  // Agent Memory State
  const [agentMemory, setAgentMemory] = useState<AgentMemory>({
    shortTerm: [],
    longTerm: [],
    workingContext: ''
  });
  
  const chatSessionRef = useRef<Chat | null>(null);
  const currentModeRef = useRef<AppMode>(mode);

  const activeChapter = chapters.find(c => c.id === activeChapterId) || chapters[0];

  // Build Agent Context
  const agentContext: AgentContext = {
    projectTitle,
    chapters,
    activeChapterId,
    notes,
    memory: agentMemory
  };

  // Load saved data
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.title) setProjectTitle(parsed.title);
        if (parsed.notes) setNotes(parsed.notes);
        if (parsed.agentMemory) setAgentMemory(parsed.agentMemory);
        
        if (parsed.chapters && Array.isArray(parsed.chapters)) {
          setChapters(parsed.chapters);
          if (parsed.chapters.length > 0) setActiveChapterId(parsed.chapters[0].id);
        } else if (parsed.content) {
          const legacyChapter: Chapter = { id: 'legacy', title: 'Capítulo Importado', content: parsed.content, order: 0 };
          setChapters([legacyChapter]);
          setActiveChapterId('legacy');
        }
      } catch (e) {
        console.error("Failed to load saved draft", e);
      }
    }
  }, []);

  // Auto-save
  useEffect(() => {
    const interval = setInterval(() => {
      handleSaveDraft(false);
    }, 30000);
    return () => clearInterval(interval);
  }, [projectTitle, chapters, notes, agentMemory]);

  // Init Chat
  useEffect(() => {
    if (mode !== AppMode.AGENT && (!chatSessionRef.current || currentModeRef.current !== mode)) {
      chatSessionRef.current = createChatSession(mode);
      currentModeRef.current = mode;
    }
  }, [mode]);

  const showNotification = (message: string) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: '' }), 3000);
  };

  const handleSaveDraft = (notify = true) => {
    const data = {
      title: projectTitle,
      chapters: chapters,
      notes: notes,
      agentMemory: agentMemory,
      lastModified: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (notify) showNotification("Projeto salvo com sucesso!");
  };

  // Handle Agent applying text
  const handleApplyAgentText = (text: string, target: 'chapter' | 'notes') => {
    if (target === 'chapter') {
      updateChapterContent(activeChapterId, activeChapter.content + '\n\n' + text);
      showNotification('Texto aplicado ao capítulo!');
    } else {
      setNotes(prev => prev + '\n\n' + text);
      showNotification('Texto salvo nas notas!');
    }
  };


  // Import Content Handler
  const handleImportContent = (fileText: string) => {
    if (activeTab === 'notes') {
      setNotes(prev => prev + "\n\n" + fileText);
      showNotification("Adicionado às Notas");
      return;
    }

    const shouldReplace = window.confirm(
      `Detectei um arquivo para importação. Como deseja prosseguir?\n\n'OK' para SUBSTITUIR a estrutura atual.\n'Cancelar' para ANEXAR ao capítulo atual.`
    );

    if (!shouldReplace) {
      updateChapterContent(activeChapterId, activeChapter.content + "\n\n" + fileText);
      showNotification("Anexado ao capítulo atual");
      return;
    }

    let newChapters: Chapter[] = [];
    const splitRegex = /(?=^#{1,2}\s|^Capítulo\s\d|^Chapter\s\d)/gim;
    const parts = fileText.split(splitRegex);

    if (parts.length > 1) {
      newChapters = parts.map((part, index) => {
        const lines = part.trim().split('\n');
        let title = lines[0].replace(/^[#\s]+/, '').trim();
        if (title.length > 50) title = title.substring(0, 50) + "...";
        if (!title) title = `Capítulo ${index + 1}`;
        
        return {
          id: Date.now().toString() + index,
          title: title,
          content: part,
          order: index
        };
      }).filter(c => c.content.trim().length > 0);
    } else {
      if (fileText.length > 50000) {
        const chunkSize = 20000;
        for (let i = 0, o = 0; i < fileText.length; i += chunkSize, o++) {
          newChapters.push({
            id: Date.now().toString() + o,
            title: `Parte ${o + 1}`,
            content: fileText.substring(i, i + chunkSize),
            order: o
          });
        }
      } else {
        newChapters = [{
          id: Date.now().toString(),
          title: 'Texto Importado',
          content: fileText,
          order: 0
        }];
      }
    }

    if (newChapters.length > 0) {
      setChapters(newChapters);
      setActiveChapterId(newChapters[0].id);
      showNotification(`${newChapters.length} capítulos criados.`);
    }
  };

  // Chapter Management
  const updateChapterContent = (id: string, newContent: string) => {
    setChapters(prev => prev.map(c => c.id === id ? { ...c, content: newContent } : c));
  };

  const updateChapterTitle = (id: string, newTitle: string) => {
    setChapters(prev => prev.map(c => c.id === id ? { ...c, title: newTitle } : c));
  };

  const addChapter = () => {
    const newId = Date.now().toString();
    const newOrder = chapters.length;
    const newChapter: Chapter = { id: newId, title: `Novo Capítulo ${newOrder + 1}`, content: '', order: newOrder };
    setChapters(prev => [...prev, newChapter]);
    setActiveChapterId(newId);
  };

  const deleteChapter = (id: string) => {
    if (chapters.length <= 1) {
      showNotification("Você precisa ter pelo menos um capítulo.");
      return;
    }
    if (window.confirm("Tem certeza que deseja excluir este capítulo?")) {
      const newChapters = chapters.filter(c => c.id !== id);
      setChapters(newChapters);
      if (activeChapterId === id) {
        setActiveChapterId(newChapters[0].id);
      }
    }
  };

  // Chat Message Handler (for non-agent modes)
  const handleSendMessage = async (text: string) => {
    if (!chatSessionRef.current) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: text
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    const modelMsgId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: modelMsgId, role: 'model', text: '' }]);

    try {
      let context = '';
      
      if (mode === AppMode.DRAFTS || mode === AppMode.CURATOR || mode === AppMode.OUTLINE) {
        context += `NOTAS/RASCUNHOS:\n${notes}\n\n`;
      }
      
      const otherChaptersSummary = chapters
        .filter(c => c.id !== activeChapterId)
        .map(c => `- ${c.title} (Resumo: ${c.content.substring(0, 100)}...)`)
        .join('\n');

      if (mode === AppMode.EDITOR || mode === AppMode.GHOSTWRITER || mode === AppMode.WRITING || mode === AppMode.READING || mode === AppMode.DRAFTS) {
        context += `ESTRUTURA DO LIVRO:\n${otherChaptersSummary}\n\n`;
        context += `CAPÍTULO ATUAL EM FOCO (${activeChapter.title}):\n${activeChapter.content}`;
      }
      
      const stream = sendMessageStream(chatSessionRef.current, text, context);
      
      let fullText = '';
      const sourceMap = new Map<string, {uri: string, title: string}>();

      for await (const chunk of stream) {
        fullText += chunk.text;
        if (chunk.groundingChunks) {
          chunk.groundingChunks.forEach(gc => {
            if (gc.web?.uri && gc.web?.title) {
              sourceMap.set(gc.web.uri, { uri: gc.web.uri, title: gc.web.title });
            }
          });
        }
        const currentSources = Array.from(sourceMap.values());
        setMessages(prev => prev.map(msg => 
          msg.id === modelMsgId 
            ? { ...msg, text: fullText, groundingSources: currentSources.length > 0 ? currentSources : undefined } 
            : msg
        ));
      }

    } catch (error) {
      console.error(error);
      setMessages(prev => prev.map(msg => 
        msg.id === modelMsgId 
          ? { ...msg, text: "Ocorreu um erro ao processar sua solicitação.", isError: true } 
          : msg
      ));
    } finally {
      setIsLoading(false);
    }
  };

  // AI Helper Functions
  const handleRequestSummary = () => {
    const fullBook = chapters.map(c => c.content).join('\n\n');
    const prompt = `Analise o LIVRO COMPLETO e gere um resumo instigante (blurb).\n\nLIVRO:\n${fullBook.substring(0, 50000)}`;
    handleSendMessage(prompt);
  };

  const handleRequestCTA = () => handleSendMessage("Analise este capítulo atual e crie um Call to Action (CTA) curto.");
  const handleRequestCritique = () => { setMode(AppMode.EDITOR); handleSendMessage("Atue como o Editor Cruel. Analise criticamente o CAPÍTULO ATUAL."); };
  
  const handleRequestImage = async () => {
    const contextText = activeTab === 'content' ? activeChapter.content : notes;
    const context = `Livro: ${projectTitle}. Capítulo: ${activeChapter.title}. Trecho: ${contextText.substring(0, 1000)}...`;
    const prompt = `Crie uma ilustração estilo cinematográfico para esta cena: ${context}`;
    
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', text: "Gere uma imagem desta cena." }]);
    setIsLoading(true);

    try {
      const base64Image = await generateImage(prompt);
      if (base64Image) {
        setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: 'model', text: 'Aqui está:', imageUri: base64Image }]);
      } else {
        throw new Error('No image');
      }
    } catch (e) {
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: 'model', text: 'Erro ao gerar imagem.'}]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestDiagram = () => handleSendMessage("Crie um Diagrama Mermaid do fluxo narrativo deste capítulo.");
  const handleRequestStructure = () => handleSendMessage("Crie um diagrama Mermaid (graph TD) da estrutura dos capítulos do livro.");
  const handleRequestWorkflow = () => handleSendMessage("Crie um diagrama Mermaid do fluxo de trabalho de escrita.");
  const handleRequestSynonyms = (text: string, context: string) => handleSendMessage(`Sugira sinônimos elegantes para "${text}" no contexto: "...${context}..."`);
  
  const handleRequestIcon = async (title: string): Promise<string> => {
    if (!chatSessionRef.current) return '📄';
    try {
      const result = await chatSessionRef.current.sendMessage({ message: `Sugira um único emoji para o título "${title}". Responda APENAS com o emoji.` });
      return (result.text || '').trim().substring(0, 2) || '📄';
    } catch (e) { return '📄'; }
  };

  const clearChat = () => {
    setMessages([]);
    if (mode !== AppMode.AGENT) {
      chatSessionRef.current = createChatSession(mode);
    }
  };

  const wordCount = activeTab === 'notes' 
    ? notes.trim().split(/\s+/).length 
    : chapters.reduce((acc, c) => acc + (c.content.trim().length > 0 ? c.content.trim().split(/\s+/).length : 0), 0);

  // Determine which panel to show
  const showAgentPanel = mode === AppMode.AGENT;
  const showAssistantPanel = !showAgentPanel && mode !== AppMode.WRITING && mode !== AppMode.READING;

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100 relative">
      <Sidebar 
        currentMode={mode} 
        setMode={setMode} 
        wordCount={wordCount}
        onImport={handleImportContent}
      />
      
      <main className="flex-1 flex overflow-hidden relative">
        <EditorArea 
          chapters={chapters}
          activeChapterId={activeChapterId}
          setActiveChapterId={setActiveChapterId}
          onUpdateChapterContent={updateChapterContent}
          onUpdateChapterTitle={updateChapterTitle}
          onAddChapter={addChapter}
          onDeleteChapter={deleteChapter}
          
          notes={notes}
          onNotesChange={setNotes}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          
          projectTitle={projectTitle}
          onProjectTitleChange={setProjectTitle}
          
          onImport={handleImportContent}
          onRequestSummary={handleRequestSummary}
          onRequestCTA={handleRequestCTA}
          onSave={() => handleSaveDraft(true)}
          onRequestImage={handleRequestImage}
          onRequestDiagram={handleRequestDiagram}
          onRequestStructure={handleRequestStructure}
          onRequestWorkflow={handleRequestWorkflow}
          onRequestCritique={handleRequestCritique}
          onRequestSynonyms={handleRequestSynonyms}
          onRequestIcon={handleRequestIcon}
          mode={mode}
        />
        
        {/* Agent Panel */}
        {showAgentPanel && (
          <div className="w-[420px] flex-shrink-0 border-l border-gray-200 shadow-xl bg-white">
            <AgentPanel 
              context={agentContext}
              onApplyText={handleApplyAgentText}
            />
          </div>
        )}

        {/* Assistant Panel (legacy modes) */}
        {showAssistantPanel && (
          <div className="w-96 flex-shrink-0 border-l border-gray-200 shadow-xl bg-white">
            <AssistantPanel 
              mode={mode}
              messages={messages}
              isLoading={isLoading}
              onSendMessage={handleSendMessage}
              onClearChat={clearChat}
            />
          </div>
        )}
      </main>

      {/* Toast Notification */}
      {toast.show && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 z-50">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
