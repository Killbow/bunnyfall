// Co-op and Vaskarra's sounds, and the co-op marks, in a browser: each sound rendered through a real OfflineAudioContext (it must make sound,
// within the mix's level), and the enhanced reticle drawn with its real stylesheet in each mark state.
// Run: node tools/coopSoundsProbe.mjs [--shots <dir>]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { startProbe } from './lib/probe.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const probe = await startProbe({ port: 5198, viewport: { width: 420, height: 160 } });
await probe.open('/');
const sounds = await probe.page.evaluate(async () => {
  const { playCoopSound, COOP_SOUNDS } = await import('/src/audio/coopSounds.js');
  const { playWidowSound, WIDOW_SOUNDS } = await import('/src/audio/widowSounds.js');
  const out = {};
  const all = [...Object.keys(COOP_SOUNDS).map((k) => [k, playCoopSound]), ...Object.keys(WIDOW_SOUNDS).map((k) => [`widow ${k}`, (_, o) => playWidowSound(k, o)])];
  for (const [kind, play] of all) {
    const c = new OfflineAudioContext(1, 44100, 44100);
    // An offline context reads 'suspended' until it renders; the game's own context is running when a sound plays.
    const live = new Proxy(c, { get: (t, k) => (k === 'state' ? 'running' : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
    const ok = play(kind, { ctx: live, bus: c.destination });
    const buf = await c.startRendering();
    const d = buf.getChannelData(0);
    let peak = 0, sum = 0, lastLoud = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); peak = Math.max(peak, a); sum += d[i] * d[i]; if (a > 0.01) lastLoud = i; }
    out[kind] = { ok, peak, rms: Math.sqrt(sum / d.length), lengthS: lastLoud / 44100, finite: d.every(Number.isFinite) };
  }
  return out;
});
for (const [k, s] of Object.entries(sounds)) {
  await probe.check(`${k}: scheduled`, s.ok === true);
  await probe.check(`${k}: makes sound`, s.peak > 0.05 && s.finite, `peak ${s.peak.toFixed(3)}, rms ${s.rms.toFixed(4)}`);
  await probe.check(`${k}: within the mix (never clips)`, s.peak < 1, `peak ${s.peak.toFixed(3)}`);
  await probe.check(`${k}: short`, s.lengthS > 0.05 && s.lengthS < 1.3, `${s.lengthS.toFixed(2)} s audible`);
}
// The enhanced reticle with its real stylesheet, in each state.
await probe.page.evaluate(async () => {
  const { injectEnhancedStyle } = await import('/src/ui/enhancedStyle.js');
  injectEnhancedStyle(document);
  document.body.style.cssText = 'margin:0;background:#3a3f45';
  for (const [i, cls] of ['', ' covered', ' covering', ' spring', ' guard covered covering spring'].entries()) {
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;z-index:99999;left:${10 + i * 80}px;top:40px;width:80px;height:100px;background:#3a3f45`;
    host.className = 'dagger-enhanced-hud';
    const r = document.createElement('div'); r.className = `hud-reticle${cls}`; r.id = `r${i}`;
    for (const c of ['hud-cross', 'hud-guardbars', 'hud-coverbars', 'hud-springmark']) { const e = document.createElement('i'); e.className = c; r.append(e); }
    host.append(r); document.body.append(host);
  }
});
const shown = await probe.page.evaluate(() => [0, 1, 2, 3, 4].map((i) => {
  const r = document.getElementById(`r${i}`), cs = (sel, pseudo) => getComputedStyle(r.querySelector(sel), pseudo);
  return { top: cs('.hud-coverbars', '::before').display, bottom: cs('.hud-coverbars', '::after').display, spring: cs('.hud-springmark').display, colour: cs('.hud-coverbars', '::before').backgroundColor };
}));
await probe.check('no marks by default', shown[0].top === 'none' && shown[0].bottom === 'none' && shown[0].spring === 'none', JSON.stringify(shown[0]));
await probe.check('covered: the bar above', shown[1].top === 'block' && shown[1].bottom === 'none', JSON.stringify(shown[1]));
await probe.check('covering: the bar below', shown[2].bottom === 'block' && shown[2].top === 'none', JSON.stringify(shown[2]));
await probe.check('spring: the chevron', shown[3].spring === 'block', JSON.stringify(shown[3]));
await probe.check('the bars take a theme token colour', !/rgba\(0, 0, 0, 0\)/.test(shown[1].colour), shown[1].colour);
if (shots) { mkdirSync(shots, { recursive: true }); await probe.page.screenshot({ path: join(shots, 'coop-reticle.png') }); }
await probe.check('no page error', probe.errors.length === 0, probe.errors.join(' | '));
process.exit(await probe.close());
