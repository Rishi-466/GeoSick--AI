// Voice typing on the device: records with the microphone, then Whisper tiny (English, 8-bit ONNX, public/models/
// whisper-tiny.en) turns it into text in the browser. Nothing is sent anywhere. The model (about 41 MB) is loaded the
// first time someone uses voice typing, and the service worker keeps it for offline use.

export const MAX_SECONDS = 30; // Whisper reads 30-second windows; recording stops there

let asr: Promise<(audio: Float32Array) => Promise<string>> | null = null;

function loadModel() {
  return (asr ??= (async () => {
    await import('./runtime');
    const { pipeline } = await import('@huggingface/transformers');
    const p = await pipeline('automatic-speech-recognition', 'whisper-tiny.en', {
      dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, device: 'wasm',
    });
    return async (audio: Float32Array) => {
      const out = await p(audio) as { text: string } | { text: string }[];
      return (Array.isArray(out) ? out.map(o => o.text).join(' ') : out.text).trim();
    };
  })().catch(e => { asr = null; throw e; }));
}

/** Mono 16 kHz samples, the input Whisper expects. */
async function toSamples(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (audio.numberOfChannels === 1) return audio.getChannelData(0);
    const [a, b] = [audio.getChannelData(0), audio.getChannelData(1)];
    return a.map((x, i) => (x + b[i]) / 2);
  } finally {
    ctx.close();
  }
}

export const voiceSupported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' && typeof AudioContext !== 'undefined';

/** Starts recording. Call the returned function to stop; it resolves to the text. */
export async function startRecording(): Promise<() => Promise<string>> {
  loadModel().catch(() => {}); // start loading while the person speaks
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>(resolve => { rec.onstop = () => resolve(); });
  rec.start();
  const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_SECONDS * 1000);
  return async () => {
    clearTimeout(timer);
    if (rec.state === 'recording') rec.stop();
    await stopped;
    stream.getTracks().forEach(t => t.stop());
    const samples = await toSamples(new Blob(chunks, { type: rec.mimeType }));
    return (await loadModel())(samples);
  };
}

/** For tests and the eval: text from samples that are already mono 16 kHz. */
export const transcribe = async (samples: Float32Array) => (await loadModel())(samples);
