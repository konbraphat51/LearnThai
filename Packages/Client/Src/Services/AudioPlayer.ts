/**
 * Plays audio cues: pack clips via HTMLAudio, otherwise on-device Thai speech synthesis; handles mobile autoplay limits.
 */
import type { AudioCue, Speaker } from '@learnthai/core';

/** Result of a playback attempt. */
export type PlaybackResult = 'played' | 'blocked' | 'unavailable';

const SYNTHESIS_TIMEOUT_MS = 6000;

/** Single shared audio player. */
export class AudioPlayer {
  private _voices: SpeechSynthesisVoice[] = [];
  private _isUnlocked = false;
  private _current: HTMLAudioElement | null = null;

  /** Creates a player; `baseUrl` resolves clip paths. */
  constructor(
    private _baseUrl: string,
    private readonly _speakerById: (id: string) => Speaker | undefined,
  ) {
    this._loadVoices();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener?.('voiceschanged', () => this._loadVoices());
  }

  /** Updates the base URL when a new pack loads. */
  setBaseUrl(baseUrl: string): void {
    this._baseUrl = baseUrl;
  }

  /** Whether a Thai voice exists for on-device synthesis. */
  checkThaiVoiceAvailable(): boolean {
    return this._voices.some((voice) => voice.lang.toLowerCase().startsWith('th'));
  }

  /** Whether audio has been unlocked by a user gesture. */
  checkUnlocked(): boolean {
    return this._isUnlocked;
  }

  /** Call from a tap handler: primes speech synthesis and media playback (required on iOS). */
  unlockAudio(): void {
    if (this._isUnlocked) return;
    this._isUnlocked = true;
    try {
      if (typeof speechSynthesis !== 'undefined') {
        const primer = new SpeechSynthesisUtterance(' ');
        primer.volume = 0;
        speechSynthesis.speak(primer);
      }
      const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) void new AudioContextClass().resume();
    } catch {
      // unlocking is best effort
    }
  }

  /** Stops any ongoing playback. */
  stopAudio(): void {
    this._current?.pause();
    this._current = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  /** Plays one cue and resolves when it ends. */
  async playCue(cue: AudioCue): Promise<PlaybackResult> {
    this.stopAudio();
    return cue.path ? this._playClip(`${this._baseUrl}${cue.path}`) : this._speakText(cue.text, this._speakerById(cue.speakerId));
  }

  /** Plays cues one after another (contrast playback). */
  async playSequence(cues: AudioCue[], gapMs = 350): Promise<void> {
    for (const [index, cue] of cues.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, gapMs));
      await this.playCue(cue);
    }
  }

  /** Plays an arbitrary blob (own recordings). */
  async playBlob(blob: Blob): Promise<PlaybackResult> {
    const url = URL.createObjectURL(blob);
    try {
      return await this._playClip(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private _loadVoices(): void {
    if (typeof speechSynthesis === 'undefined') return;
    this._voices = speechSynthesis.getVoices();
  }

  private _playClip(url: string): Promise<PlaybackResult> {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      this._current = audio;
      audio.onended = () => resolve('played');
      audio.onerror = () => resolve('unavailable');
      audio.play().catch(() => resolve('blocked'));
    });
  }

  private _speakText(text: string, speaker: Speaker | undefined): Promise<PlaybackResult> {
    if (typeof speechSynthesis === 'undefined') return Promise.resolve('unavailable');
    const thaiVoices = this._voices.filter((voice) => voice.lang.toLowerCase().startsWith('th'));
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'th-TH';
      const hinted = thaiVoices.find((voice) => speaker?.voiceHint && voice.name.toLowerCase().includes(speaker.voiceHint.toLowerCase()));
      const voice = hinted ?? thaiVoices[0];
      if (voice) utterance.voice = voice;
      utterance.pitch = speaker?.pitch ?? 1;
      utterance.rate = speaker?.rate ?? 0.9;
      let isSettled = false;
      const settle = (result: PlaybackResult): void => {
        if (isSettled) return;
        isSettled = true;
        resolve(result);
      };
      // some mobile browsers never fire onend; fall back to a timeout
      const timer = setTimeout(() => settle(this._isUnlocked ? 'played' : 'blocked'), SYNTHESIS_TIMEOUT_MS);
      utterance.onend = () => {
        clearTimeout(timer);
        settle('played');
      };
      utterance.onerror = (event) => {
        clearTimeout(timer);
        settle(event.error === 'not-allowed' ? 'blocked' : 'unavailable');
      };
      speechSynthesis.speak(utterance);
    });
  }
}
