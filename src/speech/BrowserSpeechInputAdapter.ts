import type { SpeechCallbacks, SpeechInputAdapter } from './SpeechInputAdapter';

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}

export class BrowserSpeechInputAdapter implements SpeechInputAdapter {
  private recognition: Recognition | null = null;
  readonly supported = Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);

  start(callbacks: SpeechCallbacks): void {
    const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Constructor) {
      callbacks.onError('Voice input is not available in this browser.');
      return;
    }
    this.cancel();
    const recognition = new Constructor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-GB';
    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result) continue;
        if (result.isFinal) final += result[0].transcript;
        else interim += result[0].transcript;
      }
      if (interim) callbacks.onInterim(interim.trim());
      if (final) callbacks.onFinal(final.trim());
    };
    recognition.onerror = () => callbacks.onError('Voice input stopped.');
    recognition.onend = callbacks.onEnd;
    this.recognition = recognition;
    recognition.start();
  }

  stop(): void {
    this.recognition?.stop();
  }

  cancel(): void {
    this.recognition?.abort();
    this.recognition = null;
  }
}
