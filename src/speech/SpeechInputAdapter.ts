export interface SpeechCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export interface SpeechInputAdapter {
  readonly supported: boolean;
  start(callbacks: SpeechCallbacks): void;
  stop(): void;
  cancel(): void;
}
