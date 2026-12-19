declare module 'text2wav' {
  export interface Text2WavOptions {
    voice?: string;
    pitch?: number;
    speed?: number;
    wordGap?: number;
    amplitude?: number;
    punctuation?: boolean;
  }

  export default function text2wav(
    text: string,
    options?: Text2WavOptions,
  ): Promise<Uint8Array>;
}
