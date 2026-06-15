// ElevenLabs text-to-speech. Generates one mp3 per scene and reports durations.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// A few good built-in voice aliases -> ElevenLabs voice IDs.
// Override per-script with `voice: "<id-or-alias>"`.
export const VOICES = {
  alice: 'Xb7hH8MSUJpSbSDYk0k2',   // clear, engaging educator (UK)
  matilda: 'XrExE9yKIg1WjnnlVkGX', // knowledgeable, professional (US)
  sarah: 'EXAVITQu4vr4xnSDxMaL',   // mature, reassuring (US)
  river: 'SAz9YHcvj6GT2YYXdXww',   // relaxed, neutral, informative (US)
  george: 'JBFqnCBsd6RMkjVDRZzb',  // warm storyteller (UK)
};

function resolveVoice(v) {
  if (!v) return VOICES.alice;
  return VOICES[v.toLowerCase()] || v; // alias or raw voice ID
}

function probeDuration(file) {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ]).toString().trim();
  return parseFloat(out);
}

/**
 * Generate narration clips for an array of scene texts.
 * @returns {Promise<{files:string[], durations:number[]}>}
 */
export async function synthScenes(texts, { voice, apiKey, outDir, model = 'eleven_multilingual_v2' }) {
  if (!apiKey) throw new Error('Missing ELEVENLABS_API_KEY (set it in .env)');
  const voiceId = resolveVoice(voice);
  fs.mkdirSync(outDir, { recursive: true });
  const files = [];
  const durations = [];
  for (let i = 0; i < texts.length; i++) {
    const file = path.join(outDir, `scene${i + 1}.mp3`);
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: texts[i],
          model_id: model,
          voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true },
        }),
      }
    );
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    const d = probeDuration(file);
    files.push(file);
    durations.push(d);
    console.log(`  voiceover ${i + 1}/${texts.length}: ${d.toFixed(1)}s`);
  }
  return { files, durations };
}
