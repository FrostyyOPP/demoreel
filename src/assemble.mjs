// ffmpeg assembly: concat voiceover, sync it to the recording's play-start, encode final MP4.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function ff(args) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' }); }

// Concatenate the per-scene voiceover clips into one track.
function concatVoice(files, outDir) {
  const list = path.join(outDir, 'vo.txt');
  fs.writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  const out = path.join(outDir, 'voiceover.m4a');
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2', out]);
  return out;
}

// Find when the page goes from blank (dark) to content, so we can align audio to scene 1.
function detectContentStart(video) {
  const out = execFileSync('ffmpeg', [
    '-i', video,
    '-vf', 'fps=4,scale=120:-1,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-',
    '-f', 'null', '-',
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let t = null, y = null;
  for (const line of out.split('\n')) {
    const mt = line.match(/pts_time:([0-9.]+)/);
    if (mt) t = parseFloat(mt[1]);
    const my = line.match(/YAVG=([0-9.]+)/);
    if (my) { y = parseFloat(my[1]); if (y > 8 && t != null) return t; }
  }
  return 0.6; // fallback
}

/**
 * @param {string} video  recorded .webm
 * @param {string[]} voFiles  per-scene voiceover mp3s
 * @param {number[]} durations  per-scene durations
 * @param {[number,number]} size
 * @param {string} outMp4  final output path
 * @param {string} workDir
 */
export function assemble(video, voFiles, durations, size, outMp4, workDir) {
  const vo = concatVoice(voFiles, workDir);
  const start = detectContentStart(video);
  const lead = 0.25;                 // brief fade-in before narration
  const total = durations.reduce((a, b) => a + b, 0);
  const [w, h] = size;
  console.log(`  play-start at ${start.toFixed(2)}s; muxing ${total.toFixed(1)}s of narration`);
  fs.mkdirSync(path.dirname(outMp4), { recursive: true });
  ff([
    '-ss', String(Math.max(0, start - lead)),
    '-i', video,
    '-i', vo,
    '-filter_complex',
    `[0:v]scale=${w}:${h},setsar=1[v];[1:a]adelay=${Math.round(lead * 1000)}|${Math.round(lead * 1000)},apad[a]`,
    '-map', '[v]', '-map', '[a]',
    '-t', String(total + lead + 0.5),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    outMp4,
  ]);
  return outMp4;
}
