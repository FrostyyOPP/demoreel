// End-to-end: script.yaml -> voiceover -> recorded demo -> synced MP4.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { synthScenes } from './tts.mjs';
import { buildPlayer } from './player.mjs';
import { recordPage } from './record.mjs';
import { assemble } from './assemble.mjs';

function loadEnv(dir) {
  for (const p of [path.join(dir, '.env'), path.join(process.cwd(), '.env')]) {
    if (fs.existsSync(p)) {
      for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
}

export async function build(scriptPath, opts = {}) {
  const scriptDir = path.dirname(path.resolve(scriptPath));
  loadEnv(scriptDir);
  loadEnv(path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'));

  const script = YAML.parse(fs.readFileSync(scriptPath, 'utf8'));
  const name = (script.title || 'demo').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const outDir = path.resolve(opts.out || path.join(scriptDir, 'out', name));
  const workDir = path.join(outDir, 'work');
  fs.mkdirSync(workDir, { recursive: true });

  const texts = (script.scenes || []).map((s) => s.say || '');
  if (!texts.length) throw new Error('Script has no scenes.');
  if (!texts.every(Boolean)) throw new Error('Every scene needs a `say:` line (the narration).');

  console.log(`\n[1/4] Generating voiceover (${texts.length} scenes)…`);
  const { files, durations } = await synthScenes(texts, {
    voice: script.voice,
    apiKey: process.env.ELEVENLABS_API_KEY,
    outDir: path.join(workDir, 'vo'),
  });

  console.log('[2/4] Building self-playing demo page…');
  const html = buildPlayer(script, durations, path.join(workDir, 'player.html'));

  const total = durations.reduce((a, b) => a + b, 0);
  console.log(`[3/4] Recording (~${Math.ceil(total)}s, real-time)…`);
  const size = script.size || [1920, 1080];
  const webm = await recordPage(html, size, total + 5, path.join(workDir, 'rec'));

  console.log('[4/4] Assembling final video…');
  const outMp4 = path.join(outDir, `${name}.mp4`);
  assemble(webm, files, durations, size, outMp4, workDir);

  console.log(`\n✅ Done → ${outMp4}\n`);
  return outMp4;
}
