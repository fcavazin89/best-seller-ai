// ============================================
// VOICE SERVICE - Speech Recognition & Synthesis
// ============================================

// Speech Synthesis (Text-to-Speech)
export const speak = (text: string): Promise<void> => {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      resolve();
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Wait for voices to load
    const setVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find(v => v.lang.includes('pt-BR')) || 
                      voices.find(v => v.lang.includes('pt')) ||
                      voices[0];
      if (ptVoice) {
        utterance.voice = ptVoice;
      }
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      setVoice();
    } else {
      window.speechSynthesis.onvoiceschanged = setVoice;
    }

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });
};

// Stop speaking
export const stopSpeaking = () => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
};

// Check if voice features are supported
export const isVoiceSupported = () => {
  const hasSynthesis = 'speechSynthesis' in window;
  const hasRecognition = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
  return { synthesis: hasSynthesis, recognition: hasRecognition };
};

// Create speech recognition instance
export const createRecognition = (
  onResult: (text: string, isFinal: boolean) => void,
  onStart: () => void,
  onEnd: () => void,
  onError: (error: string) => void
) => {
  const SpeechRecognition = (window as any).SpeechRecognition || 
                            (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    console.warn('Speech recognition not supported');
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'pt-BR';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event: any) => {
    const result = event.results[event.results.length - 1];
    const transcript = result[0].transcript;
    onResult(transcript, result.isFinal);
  };

  recognition.onerror = (event: any) => {
    console.error('Speech recognition error:', event.error);
    onError(event.error);
  };

  recognition.onstart = () => {
    console.log('Speech recognition started');
    onStart();
  };

  recognition.onend = () => {
    console.log('Speech recognition ended');
    onEnd();
  };

  return recognition;
};
