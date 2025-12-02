
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Download, Check, Sparkles, Megaphone, ZoomIn, ZoomOut, List, Save, Image as ImageIcon, Network, FileText, ChevronDown, Workflow, Gavel, Edit2, Layout, Book, Wand2, Play, Pause, GripVertical, Upload, StickyNote, PenLine, Plus, Trash2, File } from 'lucide-react';
// @ts-ignore
import mermaid from 'mermaid';
import { AppMode, Chapter } from '../types';

interface EditorAreaProps {
  chapters: Chapter[];
  activeChapterId: string;
  setActiveChapterId: (id: string) => void;
  onUpdateChapterContent: (id: string, content: string) => void;
  onUpdateChapterTitle: (id: string, title: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (id: string) => void;

  notes: string;
  onNotesChange: (value: string) => void;
  activeTab: 'content' | 'notes';
  setActiveTab: (tab: 'content' | 'notes') => void;
  
  projectTitle: string;
  onProjectTitleChange: (value: string) => void;
  
  onImport: (content: string) => void;
  onRequestSummary: () => void;
  onRequestCTA: () => void;
  onSave: () => void;
  onRequestImage: () => void;
  onRequestDiagram: () => void;
  onRequestStructure: () => void;
  onRequestWorkflow: () => void;
  onRequestCritique: () => void;
  onRequestSynonyms: (text: string, context: string) => void;
  onRequestIcon: (title: string) => Promise<string>;
  mode?: AppMode;
}

const EditorArea: React.FC<EditorAreaProps> = ({ 
  chapters,
  activeChapterId,
  setActiveChapterId,
  onUpdateChapterContent,
  onUpdateChapterTitle,
  onAddChapter,
  onDeleteChapter,

  notes,
  onNotesChange,
  activeTab,
  setActiveTab,
  
  projectTitle, 
  onProjectTitleChange, 
  onImport,
  onRequestSummary,
  onRequestCTA,
  onSave,
  onRequestImage,
  onRequestDiagram,
  onRequestStructure,
  onRequestWorkflow,
  onRequestCritique,
  onRequestSynonyms,
  onRequestIcon,
  mode
}) => {
  const [saved, setSaved] = useState(false);
  const [baseFontSize, setBaseFontSize] = useState(18); 
  const [showChapterList, setShowChapterList] = useState(true);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [viewMode, setViewMode] = useState<'EDITOR' | 'VISUAL'>('EDITOR');
  const [structureSvg, setStructureSvg] = useState<string>('');
  
  // Context Menu State
  const [selectionMenu, setSelectionMenu] = useState<{x: number, y: number, text: string, context: string} | null>(null);

  // Reading Mode State
  const [autoScroll, setAutoScroll] = useState(false);
  const scrollInterval = useRef<any>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const structureRef = useRef<HTMLDivElement>(null);
  const readingContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeChapter = chapters.find(c => c.id === activeChapterId) || chapters[0];
  
  const currentText = activeTab === 'content' ? activeChapter.content : notes;
  const currentOnChange = activeTab === 'content' 
    ? (val: string) => onUpdateChapterContent(activeChapterId, val)
    : onNotesChange;

  // Handle Mode Switching
  useEffect(() => {
    if (mode === AppMode.OUTLINE) {
        setViewMode('VISUAL');
    } else {
        setViewMode('EDITOR');
    }
    // Stop autoscroll when leaving reading mode
    if (mode !== AppMode.READING) {
        setAutoScroll(false);
    }
  }, [mode]);

  // --- Auto Scroll Logic ---
  useEffect(() => {
    if (autoScroll && mode === AppMode.READING && readingContainerRef.current) {
        scrollInterval.current = setInterval(() => {
            if (readingContainerRef.current) {
                readingContainerRef.current.scrollLeft += 1;
            }
        }, 30);
    } else {
        clearInterval(scrollInterval.current);
    }
    return () => clearInterval(scrollInterval.current);
  }, [autoScroll, mode]);

  // --- Context Menu Logic ---
  const handleMouseUpWithCoords = (e: React.MouseEvent) => {
    if (mode === AppMode.READING) return;
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0 && textareaRef.current) {
         const text = selection.toString();
         const start = textareaRef.current.selectionStart;
         const end = textareaRef.current.selectionEnd;
         const context = textareaRef.current.value.substring(Math.max(0, start - 50), Math.min(textareaRef.current.value.length, end + 50));
         
         setSelectionMenu({
             x: e.clientX,
             y: e.clientY - 40,
             text,
             context
         });
    } else {
        setSelectionMenu(null);
    }
  };

  const handleManualSave = () => {
    onSave();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // --- Export Logic ---
  const downloadFile = (fileContent: string, extension: string, mimeType: string = 'text/plain') => {
    const filename = activeTab === 'content' ? projectTitle : 'NOTAS_PROJETO';
    const element = document.createElement("a");
    const file = new Blob([fileContent], {type: mimeType});
    element.href = URL.createObjectURL(file);
    element.download = `${filename.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${extension}`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    setShowExportMenu(false);
  };

  const handleDownloadSvg = () => {
    if (!structureSvg) return;
    const blob = new Blob([structureSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const element = document.createElement("a");
    element.href = url;
    element.download = `${projectTitle.replace(/[^a-z0-9]/gi, '_')}_structure.svg`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const getFullContent = () => activeTab === 'content' ? chapters.map(c => `# ${c.title}\n\n${c.content}`).join('\n\n') : notes;

  const handleExportTXT = () => downloadFile(getFullContent(), 'txt');
  const handleExportMD = () => downloadFile(getFullContent(), 'md');
  const handleExportLaTeX = () => downloadFile(`\\documentclass{book}\n\\title{${projectTitle}}\n\\begin{document}\n\\maketitle\n${getFullContent()}\n\\end{document}`, 'tex');
  const handleExportEPUB = () => downloadFile(`<html><head><title>${projectTitle}</title></head><body><h1>${projectTitle}</h1>${getFullContent().replace(/\n/g, '<br/>')}</body></html>`, 'html', 'application/xhtml+xml');
  const handleExportMOBI = () => downloadFile(`<html><head><title>${projectTitle}</title></head><body><h1>${projectTitle}</h1>${getFullContent().replace(/\n/g, '<br/>')}</body></html>`, 'html', 'application/x-mobipocket-ebook');

  // --- Render Mermaid ---
  useEffect(() => {
    if (viewMode === 'VISUAL' && mode !== AppMode.READING) {
        const renderDiagram = async () => {
            const rootLabel = activeTab === 'content' ? projectTitle : 'Notas';
            let mermaidCode = `mindmap\n  root((${rootLabel}))\n`;
            
            if (activeTab === 'content') {
                chapters.forEach(c => {
                    mermaidCode += `    ${c.title.replace(/[\(\)\[\]]/g, '')}\n`;
                    // Heuristic: Add some details if content is small, otherwise just chapter titles
                    if (c.content.length < 500) {
                        mermaidCode += `      ::icon(fa fa-book)\n`;
                    }
                });
            } else {
                 mermaidCode += '    (Notas de Pesquisa)\n';
            }

            try {
                mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' });
                const id = `structure-${Math.random().toString(36).substr(2, 9)}`;
                if (structureRef.current) {
                    structureRef.current.innerHTML = '';
                    const { svg } = await mermaid.render(id, mermaidCode);
                    setStructureSvg(svg);
                    structureRef.current.innerHTML = svg;
                }
            } catch (e) {
                if (structureRef.current) structureRef.current.innerHTML = '<div class="text-red-500 p-4">Erro ao renderizar.</div>';
            }
        };
        renderDiagram();
    }
  }, [viewMode, chapters, projectTitle, mode, activeTab, notes]);

  // --- Reading Mode Render ---
  if (mode === AppMode.READING) {
      const fullBookContent = chapters.map(c => `${c.title.toUpperCase()}\n\n${c.content}`).join('\n\n\n***\n\n\n');
      return (
          <div className="flex-1 h-full bg-[#f8f5e6] text-slate-800 overflow-hidden relative font-serif">
              <div ref={readingContainerRef} className="h-full w-full overflow-x-auto overflow-y-hidden p-12 md:p-20" style={{ columnWidth: 'calc(100vw - 160px)', columnGap: '80px', height: '100%' }}>
                  <h1 className="text-4xl font-bold mb-12 text-center">{projectTitle}</h1>
                  <div className="text-xl leading-relaxed whitespace-pre-wrap text-justify" style={{ textAlignLast: 'left' }}>
                      {fullBookContent}
                  </div>
              </div>
              <div className="absolute bottom-6 right-6 flex gap-2">
                  <button 
                    onClick={() => setAutoScroll(!autoScroll)}
                    className="p-3 bg-slate-800 text-white rounded-full shadow-lg hover:scale-105 transition-transform"
                    title={autoScroll ? "Pausar Rolagem" : "Iniciar Leitura Automática"}
                  >
                      {autoScroll ? <Pause size={20} /> : <Play size={20} />}
                  </button>
              </div>
          </div>
      );
  }

  return (
    <div className="flex-1 h-full overflow-hidden bg-paper relative print:overflow-visible flex flex-col transition-colors duration-500">
      
      {/* Selection Context Menu */}
      {selectionMenu && (
          <div 
            className="fixed z-50 bg-white shadow-xl rounded-lg border border-slate-200 p-1 flex flex-col animate-in fade-in zoom-in-95 duration-100"
            style={{ left: selectionMenu.x, top: selectionMenu.y }}
          >
              <button 
                onClick={() => {
                    onRequestSynonyms(selectionMenu.text, selectionMenu.context);
                    setSelectionMenu(null);
                }}
                className="flex items-center gap-2 px-3 py-2 hover:bg-indigo-50 text-slate-700 rounded text-sm font-medium"
              >
                  <Wand2 size={14} className="text-indigo-600" />
                  Melhorar Texto
              </button>
          </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-white/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
             <button 
                onClick={() => setShowChapterList(!showChapterList)}
                className={`p-2 rounded-lg transition-all ${showChapterList ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}
             >
                <List size={20} />
             </button>
             
             {/* Project Title Input */}
             <input
                type="text"
                value={projectTitle}
                onChange={(e) => onProjectTitleChange(e.target.value)}
                className="font-serif font-bold text-xl text-slate-800 bg-transparent border-none focus:ring-0 p-0 hover:bg-white/50 rounded px-2"
                placeholder="Título do Livro"
            />
          </div>

          <div className="flex items-center gap-1">
             {/* Visual Mode */}
             {mode === AppMode.OUTLINE && (
                <button 
                    onClick={() => setViewMode(viewMode === 'EDITOR' ? 'VISUAL' : 'EDITOR')}
                    className={`p-2 rounded-lg transition-all ${viewMode === 'VISUAL' ? 'bg-cyan-100 text-cyan-700' : 'text-slate-500 hover:text-cyan-600'}`}
                    title="Alternar Visualização"
                >
                    {viewMode === 'EDITOR' ? <Layout size={18} /> : <Edit2 size={18} />}
                </button>
             )}

             {/* Tools */}
             <button onClick={onRequestDiagram} className="p-2 text-indigo-500 hover:bg-indigo-50 rounded-lg" title="Gerar Diagrama"><Network size={18} /></button>
             <button onClick={onRequestImage} className="p-2 text-indigo-500 hover:bg-indigo-50 rounded-lg" title="Gerar Imagem"><ImageIcon size={18} /></button>
             <div className="w-px h-5 bg-slate-200 mx-1"></div>
             
             <button onClick={onRequestSummary} className="p-2 text-purple-500 hover:bg-purple-50 rounded-lg" title="Gerar Resumo"><Sparkles size={18} /></button>
             <button onClick={onRequestCritique} className="p-2 text-red-500 hover:bg-red-50 rounded-lg" title="Crítica"><Gavel size={18} /></button>
             <div className="w-px h-5 bg-slate-200 mx-1"></div>

             <button onClick={handleManualSave} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg" title="Salvar">
                {saved ? <Check size={18} className="text-emerald-500" /> : <Save size={18} />}
             </button>

             {/* Export */}
             <div className="relative">
                <button onClick={() => setShowExportMenu(!showExportMenu)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg flex items-center gap-1">
                    <Download size={18} /><ChevronDown size={12} />
                </button>
                {showExportMenu && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-lg shadow-xl border border-slate-100 py-1 overflow-hidden z-30">
                        <button onClick={handleExportTXT} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-sm flex gap-2"><FileText size={14} /> Texto (.txt)</button>
                        <button onClick={handleExportMD} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-sm flex gap-2"><FileText size={14} /> Markdown (.md)</button>
                        <button onClick={handleExportEPUB} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-sm flex gap-2"><Book size={14} /> EPUB (HTML)</button>
                    </div>
                )}
            </div>
          </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        
        {/* CHAPTER LIST SIDEBAR */}
        {showChapterList && activeTab === 'content' && (
            <div className="w-64 bg-slate-50 border-r border-slate-200 flex flex-col h-full flex-shrink-0 animate-in slide-in-from-left duration-300">
                <div className="p-3 border-b border-slate-200 flex justify-between items-center bg-white">
                    <span className="text-xs font-bold text-slate-500 uppercase">Capítulos</span>
                    <button onClick={onAddChapter} className="p-1 hover:bg-slate-100 rounded text-indigo-600" title="Novo Capítulo">
                        <Plus size={16} />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {chapters.map((chapter, index) => (
                        <div 
                            key={chapter.id}
                            className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activeChapterId === chapter.id 
                                ? 'bg-white border border-indigo-200 shadow-sm text-indigo-700' 
                                : 'text-slate-600 hover:bg-slate-200/50'
                            }`}
                            onClick={() => setActiveChapterId(chapter.id)}
                        >
                            <div className="flex items-center gap-2 overflow-hidden">
                                <File size={14} className={activeChapterId === chapter.id ? 'text-indigo-500' : 'text-slate-400'} />
                                <span className="text-sm font-medium truncate">{chapter.title}</span>
                            </div>
                            <button 
                                onClick={(e) => { e.stopPropagation(); onDeleteChapter(chapter.id); }}
                                className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 transition-opacity"
                            >
                                <Trash2 size={12} />
                            </button>
                        </div>
                    ))}
                </div>
                
                {/* Tabs Switcher at Bottom of Sidebar */}
                <div className="p-3 border-t border-slate-200 bg-white">
                     <div className="flex bg-slate-100 p-1 rounded-lg">
                         <button onClick={() => setActiveTab('content')} className={`flex-1 py-1.5 text-xs font-medium rounded-md text-center ${activeTab === 'content' ? 'bg-white shadow text-indigo-600' : 'text-slate-500'}`}>Manuscrito</button>
                         <button onClick={() => setActiveTab('notes')} className={`flex-1 py-1.5 text-xs font-medium rounded-md text-center ${activeTab === 'notes' ? 'bg-white shadow text-amber-600' : 'text-slate-500'}`}>Notas</button>
                     </div>
                </div>
            </div>
        )}

        {/* MAIN EDITOR */}
        <div className="flex-1 flex flex-col relative overflow-hidden h-full">
            {viewMode === 'VISUAL' ? (
                <div className="flex-1 overflow-auto p-8 flex flex-col items-center">
                    <div ref={structureRef} className="mermaid bg-white p-6 rounded-2xl shadow-sm border w-full max-w-4xl"></div>
                    <button onClick={() => setViewMode('EDITOR')} className="mt-8 text-indigo-600 hover:underline">Voltar para edição</button>
                </div>
            ) : (
                <div className={`flex-1 w-full max-w-4xl mx-auto flex flex-col h-full ${activeTab === 'notes' ? 'bg-amber-50/30' : ''}`}>
                    
                    {activeTab === 'content' && (
                        <div className="px-8 pt-8 pb-4">
                            <input
                                type="text"
                                value={activeChapter.title}
                                onChange={(e) => onUpdateChapterTitle(activeChapterId, e.target.value)}
                                style={{ fontSize: `${baseFontSize * 1.5}px` }}
                                className="w-full font-serif font-bold text-ink bg-transparent border-none focus:ring-0 focus:outline-none placeholder-gray-300"
                                placeholder="Título do Capítulo"
                            />
                        </div>
                    )}
                    
                    {activeTab === 'notes' && !showChapterList && (
                         <div className="px-8 pt-4 pb-2 flex justify-between items-center">
                             <span className="text-xs font-bold text-amber-500 uppercase tracking-widest flex items-center gap-2">
                                <StickyNote size={12} /> Área de Notas & Pesquisa
                             </span>
                             <button onClick={() => setActiveTab('content')} className="text-xs text-indigo-600 hover:underline">Voltar ao Manuscrito</button>
                         </div>
                    )}

                    <div className="flex-1 px-8 pb-8 h-full overflow-hidden">
                        <textarea
                            ref={textareaRef}
                            value={currentText}
                            onChange={(e) => currentOnChange(e.target.value)}
                            onMouseUp={handleMouseUpWithCoords}
                            style={{ fontSize: `${baseFontSize}px`, lineHeight: '1.8' }}
                            className={`w-full h-full resize-none bg-transparent border-none focus:ring-0 focus:outline-none font-sans text-gray-800 leading-relaxed ${activeTab === 'notes' ? 'text-slate-600 font-mono text-sm' : ''}`}
                            spellCheck={false}
                            placeholder={activeTab === 'content' ? "Escreva este capítulo..." : "Suas notas de pesquisa..."}
                        />
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default EditorArea;
