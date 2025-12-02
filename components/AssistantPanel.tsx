import React, { useEffect, useRef, useState } from 'react';
import { Send, Bot, User, Globe, ExternalLink, RefreshCw, StopCircle, Download, Image as ImageIcon } from 'lucide-react';
import { AppMode, ChatMessage } from '../types';
// @ts-ignore
import mermaid from 'mermaid';

interface AssistantPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  mode: AppMode;
  onClearChat: () => void;
}

interface MermaidBlockProps {
  code: string;
}

// Internal component to handle Mermaid rendering safely
const MermaidBlock: React.FC<MermaidBlockProps> = ({ code }) => {
  const [svg, setSvg] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const render = async () => {
      try {
        mermaid.initialize({ startOnLoad: false, theme: 'neutral' });
        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
        const { svg } = await mermaid.render(id, code);
        setSvg(svg);
      } catch (e) {
        console.error('Mermaid render error:', e);
        setSvg('<div class="text-red-500 text-xs p-2">Erro ao renderizar diagrama.</div>');
      }
    };
    render();
  }, [code]);

  const handleDownload = () => {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diagrama.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="my-3 relative group">
      <div 
        ref={ref} 
        className="mermaid overflow-x-auto bg-white p-4 rounded-lg border border-slate-200 shadow-sm"
        dangerouslySetInnerHTML={{ __html: svg }} 
      />
      {svg && (
        <button 
            onClick={handleDownload}
            className="absolute top-2 right-2 bg-white/90 p-1.5 rounded text-slate-500 hover:text-indigo-600 border border-slate-200 opacity-0 group-hover:opacity-100 transition-all"
            title="Baixar Diagrama (SVG)"
        >
            <Download size={14} />
        </button>
      )}
    </div>
  );
};

const AssistantPanel: React.FC<AssistantPanelProps> = ({ 
  messages, 
  onSendMessage, 
  isLoading, 
  mode,
  onClearChat
}) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input);
    setInput('');
  };

  const getModeColor = () => {
    switch(mode) {
        case AppMode.DRAFTS: return 'text-amber-600 bg-amber-50 border-amber-200';
        case AppMode.OUTLINE: return 'text-cyan-600 bg-cyan-50 border-cyan-200';
        case AppMode.CURATOR: return 'text-emerald-600 bg-emerald-50 border-emerald-200';
        case AppMode.GHOSTWRITER: return 'text-purple-600 bg-purple-50 border-purple-200';
        case AppMode.EDITOR: return 'text-red-600 bg-red-50 border-red-200';
        default: return 'text-slate-600';
    }
  };

  const getModeTitle = () => {
    switch(mode) {
        case AppMode.DRAFTS: return 'Organizador de Rascunhos';
        case AppMode.OUTLINE: return 'Arquiteto (Esboço & Estrutura)';
        case AppMode.CURATOR: return 'Curador (Pesquisa)';
        case AppMode.GHOSTWRITER: return 'Ghostwriter (Criação)';
        case AppMode.EDITOR: return 'Editor Cruel (Revisão Crítica)';
        default: return 'Assistente';
    }
  };

  // Helper to parse text for mermaid blocks
  const renderMessageContent = (text: string) => {
    const parts = text.split(/(```mermaid[\s\S]*?```)/g);
    return parts.map((part, index) => {
        if (part.startsWith('```mermaid')) {
            const code = part.replace('```mermaid', '').replace('```', '').trim();
            return <MermaidBlock key={index} code={code} />;
        }
        return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="flex flex-col h-full w-full bg-white">
      {/* Header */}
      <div className={`p-4 border-b flex justify-between items-center ${getModeColor()}`}>
        <div>
            <h2 className="font-sans font-semibold text-sm uppercase tracking-wide opacity-90">{getModeTitle()}</h2>
            <p className="text-xs opacity-70">Best-Seller Mode</p>
        </div>
        <button onClick={onClearChat} className="p-1.5 hover:bg-black/5 rounded-full transition-colors" title="Limpar conversa">
            <RefreshCw size={16} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-gray-50/50">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 p-8 opacity-60">
            <Bot size={48} className="mb-4 text-gray-300" />
            <p className="text-sm">Como posso ajudar na sua obra prima hoje?</p>
          </div>
        )}
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
              msg.role === 'user' ? 'bg-slate-700 text-white' : 'bg-white border border-gray-200 text-indigo-600 shadow-sm'
            }`}>
              {msg.role === 'user' ? <User size={14} /> : <Bot size={16} />}
            </div>
            
            <div className={`flex flex-col max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              
              {/* Generated Image */}
              {msg.imageUri && (
                <div className="mb-2 relative group rounded-xl overflow-hidden border border-gray-200 shadow-sm">
                  <img src={msg.imageUri} alt="Ilustração gerada" className="max-w-full h-auto object-cover max-h-64" />
                  <a 
                    href={msg.imageUri} 
                    download={`best-seller-illustration-${msg.id}.png`}
                    className="absolute top-2 right-2 p-2 bg-black/50 hover:bg-black/70 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm"
                  >
                    <Download size={16} />
                  </a>
                </div>
              )}

              {/* Text Content */}
              {msg.text && (
                  <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm whitespace-pre-wrap ${
                    msg.role === 'user' 
                      ? 'bg-slate-700 text-white rounded-tr-none' 
                      : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none'
                  }`}>
                    {renderMessageContent(msg.text)}
                  </div>
              )}

              {/* Grounding Sources (Citations) */}
              {msg.groundingSources && msg.groundingSources.length > 0 && (
                <div className="mt-2 w-full bg-white border border-emerald-100 rounded-lg p-2 text-xs">
                    <div className="flex items-center gap-1 text-emerald-700 font-semibold mb-1">
                        <Globe size={10} /> Fontes encontradas:
                    </div>
                    <ul className="space-y-1">
                        {msg.groundingSources.map((source, idx) => (
                            <li key={idx} className="flex items-start gap-1 text-slate-500 hover:text-emerald-600 transition-colors">
                                <ExternalLink size={10} className="mt-0.5 flex-shrink-0" />
                                <a href={source.uri} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
                                    {source.title || source.uri}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {isLoading && (
            <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-white border border-gray-200 text-indigo-600 flex items-center justify-center shadow-sm animate-pulse">
                    <Bot size={16} />
                </div>
                <div className="bg-white border border-gray-100 px-4 py-3 rounded-2xl rounded-tl-none text-gray-500 text-sm italic shadow-sm">
                    {mode === AppMode.CURATOR ? 'Pesquisando...' : mode === AppMode.EDITOR ? 'Julgando texto...' : mode === AppMode.OUTLINE ? 'Estruturando...' : mode === AppMode.DRAFTS ? 'Organizando rascunhos...' : 'Escrevendo...'}
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-gray-200">
        <form onSubmit={handleSubmit} className="relative flex items-end gap-2 bg-gray-50 p-2 rounded-xl border border-gray-200 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
                mode === AppMode.DRAFTS ? "Cole seus rascunhos/anotações aqui para eu organizar..." :
                mode === AppMode.CURATOR ? "Pergunte sobre fatos, datas ou locais..." :
                mode === AppMode.EDITOR ? "Cole um trecho para eu destruir (e reconstruir)..." :
                mode === AppMode.OUTLINE ? "Descreva sua ideia para criarmos a estrutura..." :
                "Descreva a cena ou peça um diagrama..."
            }
            className="w-full bg-transparent border-none focus:ring-0 resize-none max-h-32 min-h-[44px] py-2 text-sm text-gray-800 placeholder-gray-400"
            rows={1}
            onKeyDown={(e) => {
                if(e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                }
            }}
          />
          <button 
            type="submit" 
            disabled={isLoading || !input.trim()}
            className={`p-2.5 rounded-lg flex-shrink-0 mb-0.5 transition-all duration-200 ease-out ${
                isLoading || !input.trim() 
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md hover:scale-105 active:scale-95'
            }`}
          >
            {isLoading ? <StopCircle size={18} /> : <Send size={18} />}
          </button>
        </form>
        <div className="text-[10px] text-center text-gray-400 mt-2 font-medium">
             Gemini {mode === AppMode.CURATOR ? '2.5 Flash' : '3.0 Pro'} Ativo
        </div>
      </div>
    </div>
  );
};

export default AssistantPanel;