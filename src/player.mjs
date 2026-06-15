// Builds a self-playing demo HTML file from the parsed script + voiceover durations.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PLAYERS = {
  'code-editor': 'code-editor.html',
};

/**
 * @param {object} script  parsed YAML
 * @param {number[]} durations  per-scene voiceover durations (seconds)
 * @param {string} outHtml  path to write the player HTML
 */
export function buildPlayer(script, durations, outHtml) {
  const type = script.player || 'code-editor';
  const tplName = PLAYERS[type];
  if (!tplName) throw new Error(`Unknown player type "${type}". Available: ${Object.keys(PLAYERS).join(', ')}`);
  const tpl = fs.readFileSync(path.join(__dirname, 'templates', tplName), 'utf8');

  const demo = {
    size: script.size || [1920, 1080],
    header: script.header || { title: 'Demo', subtitle: '', badge: '' },
    schema: script.schema || [],
    scenes: (script.scenes || []).map((s) => ({ do: s.do || [] })),
    durations,
    startDelayMs: script.startDelayMs ?? 600,
  };

  // JSON is injected inside <script type="application/json"> — only need to guard a literal </script>.
  const json = JSON.stringify(demo).replace(/<\/script>/gi, '<\\/script>');
  fs.mkdirSync(path.dirname(outHtml), { recursive: true });
  fs.writeFileSync(outHtml, tpl.replace('__DEMO_JSON__', json));
  return outHtml;
}
