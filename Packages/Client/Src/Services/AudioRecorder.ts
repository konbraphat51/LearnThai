/**
 * Records microphone audio with MediaRecorder, picking a MIME type the browser supports (iOS Safari records mp4/aac).
 */

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg;codecs=opus'];

/** Whether recording can work here (secure context + APIs present). */
export function checkRecordingSupported(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/** Chooses the first supported MIME type, or '' to let the browser decide. */
export function chooseMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

/** One-shot recorder: start(), then stop() resolves with the blob. */
export class AudioRecorder {
  private _recorder: MediaRecorder | null = null;
  private _stream: MediaStream | null = null;
  private _chunks: Blob[] = [];

  /** Starts recording (asks for microphone permission the first time). */
  async startRecording(): Promise<void> {
    this._stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mimeType = chooseMimeType();
    this._recorder = mimeType ? new MediaRecorder(this._stream, { mimeType }) : new MediaRecorder(this._stream);
    this._chunks = [];
    this._recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this._chunks.push(event.data);
    };
    this._recorder.start();
  }

  /** Stops recording and returns the audio. */
  stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const recorder = this._recorder;
      if (!recorder) {
        reject(new Error('Not recording'));
        return;
      }
      recorder.onstop = () => {
        this._stream?.getTracks().forEach((track) => track.stop());
        resolve(new Blob(this._chunks, { type: recorder.mimeType || 'audio/mp4' }));
      };
      recorder.stop();
    });
  }
}
