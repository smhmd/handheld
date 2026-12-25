// TypeScript describes the events of the Web Speech API but not the recogniser itself.
interface SpeechRecognitionEventMap {
  start: Event;
  end: Event;
  result: SpeechRecognitionEvent;
  error: SpeechRecognitionErrorEvent;
}

interface SpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  addEventListener<K extends keyof SpeechRecognitionEventMap>(
    type: K,
    listener: (event: SpeechRecognitionEventMap[K]) => void,
  ): void;
}

interface Window {
  SpeechRecognition?: new () => SpeechRecognition;
  webkitSpeechRecognition?: new () => SpeechRecognition;
}
