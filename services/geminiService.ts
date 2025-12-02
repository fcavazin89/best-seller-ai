import { GoogleGenAI, GenerateContentResponse, Chat } from "@google/genai";
import { AppMode, StreamChunk } from '../types';
import { getSystemInstruction } from '../utils/prompts';

// Initialize the client
// IMPORTANT: Access process.env.API_KEY directly in the constructor
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });

export const createChatSession = (mode: AppMode) => {
  const systemInstruction = getSystemInstruction(mode);
  
  // Select model based on complexity and need for tools
  let modelName = 'gemini-2.5-flash';
  const config: any = {
    systemInstruction,
    temperature: 0.7,
  };

  // Curator needs search. Ghostwriter/Editor/Outline need high intelligence (Pro).
  if (mode === AppMode.CURATOR) {
     modelName = 'gemini-2.5-flash'; // Flash is fast and good with tools
     config.tools = [{ googleSearch: {} }];
  } else if (mode === AppMode.EDITOR || mode === AppMode.GHOSTWRITER || mode === AppMode.OUTLINE || mode === AppMode.DRAFTS) {
     modelName = 'gemini-3-pro-preview'; // Pro for reasoning and nuance
  }

  return ai.chats.create({
    model: modelName,
    config: config,
  });
};

export const generateImage = async (prompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      }
    });

    // Check for inline data (image bytes)
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Image Generation Error:", error);
    return null;
  }
};

// Limitar contexto para evitar exceder quota (max ~30k caracteres = ~7.5k tokens)
const MAX_CONTEXT_LENGTH = 30000;

const truncateContext = (context: string): string => {
  if (context.length <= MAX_CONTEXT_LENGTH) return context;
  return context.substring(0, MAX_CONTEXT_LENGTH) + '\n\n[... contexto truncado para economizar tokens ...]';
};

export const sendMessageStream = async function* (
  chat: Chat, 
  message: string,
  context?: string
): AsyncGenerator<StreamChunk> {
  
  let finalMessage = message;
  
  // If there is context (the book content), append it appropriately without overwhelming the chat logic
  if (context) {
    const truncatedContext = truncateContext(context);
    finalMessage = `CONTEXTO ATUAL DO MANUSCRITO:\n"""\n${truncatedContext}\n"""\n\nPEDIDO DO AUTOR:\n${message}`;
  }

  try {
    const result = await chat.sendMessageStream({ message: finalMessage });

    for await (const chunk of result) {
      const c = chunk as GenerateContentResponse;
      
      const text = c.text || '';
      const groundingChunks = c.candidates?.[0]?.groundingMetadata?.groundingChunks;

      yield { text, groundingChunks };
    }
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    
    // Tratamento específico para erro de quota
    if (error.message?.includes('429') || error.message?.includes('quota')) {
      yield { text: '⚠️ Limite de uso da API atingido. Aguarde 1 minuto e tente novamente.\n\nDica: O plano gratuito do Gemini tem limites. Para uso intensivo, considere o plano pago.' };
    } else {
      yield { text: `Erro: ${error.message || 'Falha na comunicação com o assistente.'}` };
    }
  }
};