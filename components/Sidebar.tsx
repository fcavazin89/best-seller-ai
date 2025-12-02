import React, { useRef, useState } from 'react';
import { BookOpen, Search, PenTool, Edit3, LayoutTemplate, FileStack, Book, Upload, Loader2, Bot, Sparkles } from 'lucide-react';
import { AppMode } from '../types';
import { extractTextFromPDF } from '../services/pdfService';

interface SidebarProps {
  currentMode: AppMode;
  setMode: (mode: AppMode) => void;
  wordCount: number;
  onImport: (content: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode, wordCount, onImport }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoadingPDF, setIsLoadingPDF] = useState(false);

  const navItems = [
    { mode: AppMode.AGENT, label: 'Agente IA', icon: Bot, desc: 'Modo Autônomo', highlight: true },
    { mode: AppMode.DRAFTS, label: 'Rascunhos', icon: FileStack, desc: 'Organizar conteúdo existente' },
    { mode: AppMode.OUTLINE, label: 'Esboço', icon: LayoutTemplate, desc: 'Estrutura e Planejamento' },
    { mode: AppMode.CURATOR, label: 'Curador', icon: Search, desc: 'Pesquisa e Fatos' },
    { mode: AppMode.GHOSTWRITER, label: 'Ghostwriter', icon: BookOpen, desc: 'Escrita Criativa' },
    { mode: AppMode.WRITING, label: 'Escrever', icon: PenTool, desc: 'Foco total' },
    { mode: AppMode.EDITOR, label: 'Editor Cruel', icon: Edit3, desc: 'Revisão Crítica' },
    { mode: AppMode.READING, label: 'Leitura', icon: Book, desc: 'Modo Imersivo' },
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Verificar se é PDF
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setIsLoadingPDF(true);
      try {
        const text = await extractTextFromPDF(file);
        if (text) {
          onImport(text);
        }
      } catch (error) {
        console.error('Erro ao ler PDF:', error);
        alert('Erro ao processar o PDF. Tente novamente.');
      } finally {
        setIsLoadingPDF(false);
      }
    } else {
      // Arquivos de texto normais
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text) {
          onImport(text);
        }
      };
      reader.readAsText(file);
    }
    // Reset input
    e.target.value = '';
  };

  return (
    <div className="w-20 lg:w-64 bg-slate-900 text-slate-300 flex flex-col h-full border-r border-slate-800 transition-all duration-300 flex-shrink-0">
      <div className="p-6 flex items-center justify-center lg:justify-start gap-3 border-b border-slate-800">
        <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center text-white font-serif font-bold">
          B
        </div>
        <span className="hidden lg:block font-serif text-white text-lg tracking-tight">BestSeller AI</span>
      </div>

      <nav className="flex-1 py-6 space-y-2 px-3 overflow-y-auto">
        {navItems.map((item) => {
          const isAgent = (item as any).highlight;
          const isActive = currentMode === item.mode;
          
          return (
            <button
              key={item.mode}
              onClick={() => setMode(item.mode)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group relative ${
                isActive
                  ? isAgent 
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-purple-900/30'
                    : 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                  : isAgent
                    ? 'hover:bg-gradient-to-r hover:from-indigo-600/20 hover:to-purple-600/20 text-indigo-400 hover:text-white border border-indigo-500/30'
                    : 'hover:bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {isAgent && !isActive && (
                <Sparkles size={10} className="absolute top-1 right-1 text-purple-400 animate-pulse" />
              )}
              <item.icon className={`w-5 h-5 ${isActive ? 'text-white' : isAgent ? 'text-indigo-400 group-hover:text-white' : 'text-slate-500 group-hover:text-white'}`} />
              <div className="hidden lg:block text-left">
                <div className="font-medium text-sm">{item.label}</div>
                <div className="text-xs opacity-60 font-light">{item.desc}</div>
              </div>
            </button>
          );
        })}
      </nav>
      
      {/* Import Section */}
      <div className="px-3 pb-2">
         <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
            accept=".txt,.md,.json,.csv,.xml,.pdf"
         />
         <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoadingPDF}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl border border-slate-800 border-dashed transition-all group ${
              isLoadingPDF 
                ? 'text-indigo-400 bg-slate-800/50 cursor-wait' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title="Importar Arquivo (TXT, MD, PDF)"
         >
            {isLoadingPDF ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5 group-hover:text-white" />
            )}
            <div className="hidden lg:block text-left">
                <div className="font-medium text-sm">
                  {isLoadingPDF ? 'Processando PDF...' : 'Importar Material'}
                </div>
                <div className="text-xs opacity-60">TXT, MD, PDF</div>
            </div>
         </button>
      </div>

      <div className="p-6 border-t border-slate-800">
        <div className="hidden lg:block">
            <h3 className="text-xs uppercase tracking-wider text-slate-500 font-semibold mb-2">Estatísticas</h3>
            <div className="flex justify-between text-sm text-slate-400">
                <span>Palavras</span>
                <span className="text-white font-mono">{wordCount}</span>
            </div>
        </div>
        <div className="lg:hidden text-center text-xs text-slate-500 font-mono">
            {wordCount}w
        </div>
      </div>
    </div>
  );
};

export default Sidebar;