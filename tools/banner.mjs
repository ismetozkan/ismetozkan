#!/usr/bin/env node
/**
 * Builds banner.svg: a terminal window in the ismetozkan.com palette whose
 * lines type themselves out, next to the site's newer visuals:
 *   - a filament field, with signals running along the threads
 *   - a "live" spark: tiny arcs flickering out of a coral dot
 *   - the scope menu: an oscilloscope trace whose wave packet travels from page to page
 * Text is converted to outlines (JetBrains Mono), because SVGs shown as images
 * on GitHub cannot load web fonts. Everything animates with CSS, which GitHub
 * plays inside images; with reduced motion the banner is a still frame.
 *
 * Usage (from a scratch folder, nothing to install in this repo):
 *   npm i opentype.js@1.3.4
 *   curl -sLO https://github.com/JetBrains/JetBrainsMono/releases/download/v2.304/JetBrainsMono-2.304.zip
 *   unzip -q JetBrainsMono-2.304.zip 'fonts/ttf/*'
 *   FONTS=./fonts/ttf node /path/to/tools/banner.mjs > /path/to/banner.svg
 *
 * Edit LINES below when the role changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const FONTS = process.env.FONTS || './fonts/ttf';
const font = (name) => opentype.parse(fs.readFileSync(path.join(FONTS, `JetBrainsMono-${name}.ttf`)).buffer);
const F = { regular: font('Regular'), bold: font('Bold'), italic: font('Italic') };

const C = {
	ink: '#0F0E0C', ink2: '#171614', paper: '#EDE8DF', muted: '#A39E94',
	faint: '#6B665E', amber: '#D4A24C', coral: '#FF6B4A', hot: '#FFDEB4', line: 'rgba(237,232,223,0.10)',
};

const W = 900, H = 290, PAD = 40;

/**
 * Each line: segments of [text, font, colour]; size; baseline y; how it appears.
 *   type: characters appear one by one, `ms` apart, with a moving caret.
 *   show: the whole line appears at once (command output).
 */
const LINES = [
	{ y: 84, size: 15, mode: 'type', ms: 85, pause: 500,
		segs: [ [ '$ ', 'regular', C.faint ], [ 'whoami', 'regular', C.paper ] ], prompt: 2 },
	{ y: 134, size: 34, mode: 'type', ms: 55, pause: 250,
		segs: [ [ 'Ismet Ozkan', 'bold', C.paper ] ] },
	{ y: 172, size: 18, mode: 'type', ms: 42, pause: 350,
		segs: [ [ 'Full-Stack Developer & ', 'regular', C.paper ], [ 'AI Specialist', 'italic', C.amber ] ], last: true },
	{ y: 208, size: 13, mode: 'show',
		segs: [ [ '@ District 35 · Utrecht, NL', 'regular', C.muted ] ] },
];

const START = 0.6; // seconds before the first keystroke
const n = (v) => +v.toFixed(2);

/* ---------- glyphs: one <path> per (font, size, char), reused with <use> ---------- */
const glyphs = new Map();
function glyph(fontKey, size, ch, fill) {
	const key = `${fontKey}|${size}|${ch}|${fill}`;
	if (!glyphs.has(key)) {
		const d = F[fontKey].getPath(ch, 0, 0, size).toPathData(2);
		glyphs.set(key, { id: `g${glyphs.size}`, d, fill });
	}
	return glyphs.get(key).id;
}

/* ---------- lines ---------- */
let t = START;
const body = [];
const css = [];
let caretN = 0;

for (const line of LINES) {
	const adv = line.size * 0.6; // JetBrains Mono: 600/1000 em advance
	const chars = line.segs.flatMap(([ text, f, fill ]) => [ ...text ].map((ch) => ({ ch, f, fill })));
	const lineStart = t;

	if (line.mode === 'show') {
		body.push(`<g class="fade" style="animation-delay:${n(t)}s">`);
	}
	chars.forEach(({ ch, f, fill }, i) => {
		const x = n(PAD + i * adv);
		if (ch !== ' ') {
			const id = glyph(f, line.size, ch, fill);
			const delay = line.mode === 'type' && i >= (line.prompt || 0) ? n(t + (i - (line.prompt || 0)) * line.ms / 1000) : n(lineStart);
			body.push(line.mode === 'type'
				? `<use href="#${id}" x="${x}" y="${line.y}" class="k" style="animation-delay:${delay}s"/>`
				: `<use href="#${id}" x="${x}" y="${line.y}"/>`);
		}
	});
	if (line.mode === 'show') {
		body.push('</g>');
		t += 0.4;
		continue;
	}

	// Caret: steps one character at a time while the line types.
	const typed = chars.length - (line.prompt || 0);
	const dur = typed * line.ms / 1000;
	const cx = n(PAD + (line.prompt || 0) * adv);
	const ch = n(line.size * 1.05), cy = n(line.y - line.size * 0.82), cw = n(adv * 0.95);
	const name = `c${caretN++}`;
	const end = t + dur + line.pause / 1000;
	// Slack after the last keyframe: animations can end at progress 0.9999,
	// so nothing important may sit exactly on 100%.
	const total = n(end + (line.last ? 0 : 0.2));
	// Percentages of a timeline that runs from 0 to `total` seconds.
	const p = (s) => n((s / total) * 100);
	if (line.last) {
		// Last line: hidden until its turn, steps along while typing, then blinks forever.
		const frames = [ `0%{opacity:0;transform:translateX(0)}` ];
		for (let i = 0; i <= typed; i++) {
			frames.push(`${p(t + i * line.ms / 1000)}%{opacity:1;transform:translateX(${n(i * adv)}px)}`);
		}
		frames.push(`100%{opacity:1;transform:translateX(${n(typed * adv)}px)}`);
		css.push(`@keyframes ${name}{${frames.join('')}}`);
		// Base style = final state (used when motion is reduced).
		body.push(`<rect class="caret last" x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${C.amber}" style="transform:translateX(${n(typed * adv)}px);animation:${name} ${total}s step-end both,blink 1.1s step-end ${total}s infinite"/>`);
	} else {
		const frames = [ `0%{opacity:0;transform:translateX(0)}`, `${p(lineStart)}%{opacity:1;transform:translateX(0)}` ];
		for (let i = 1; i <= typed; i++) {
			frames.push(`${p(t + i * line.ms / 1000)}%{opacity:1;transform:translateX(${n(i * adv)}px)}`);
		}
		frames.push(`${p(end)}%,100%{opacity:0;transform:translateX(${n(typed * adv)}px)}`);
		css.push(`@keyframes ${name}{${frames.join('')}}`);
		body.push(`<rect class="caret" x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${C.amber}" style="opacity:0;animation:${name} ${total}s step-end both"/>`);
	}
	t = end;
}

/* ---------- title bar text: ~/ismetozkan.com (logo style) ---------- */
function text(str, fontKey, size, fill, x, y) {
	const adv = size * 0.6;
	return [ ...str ].map((ch, i) => ch === ' ' ? '' : `<use href="#${glyph(fontKey, size, ch, fill)}" x="${n(x + i * adv)}" y="${y}"/>`).join('');
}
const title = [ [ '~/', 'regular', C.faint ], [ 'ismetozkan', 'bold', C.paper ], [ '.com', 'italic', C.amber ] ];
const tSize = 12, tLen = title.reduce((a, [ s ]) => a + s.length, 0), tAdv = tSize * 0.6;
let tx = n(W / 2 - (tLen * tAdv) / 2);
const titleSvg = title.map(([ s, f, fill ]) => { const out = text(s, f, tSize, fill, tx, 25); tx += s.length * tAdv; return out; }).join('');

/* ---------- deterministic randomness, so the banner only changes when the code does ---------- */
let seed = 20261213;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + rnd() * (b - a);

/* ---------- filament field: threads through a knot, signals running along them ---------- */
const field = [];
const fieldCss = [];
const cubic = (p, t) => {
	const u = 1 - t;
	return [ 0, 1 ].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
};
const knot = [ 712, 128 ];
for (let i = 0; i < 18; i++) {
	const p = [
		[ between(440, 560), between(52, 230) ],
		[ knot[0] + between(-110, 40), knot[1] + between(-95, 95) ],
		[ knot[0] + between(-40, 110), knot[1] + between(-95, 95) ],
		[ W + 20, between(48, 236) ],
	];
	const path = `M${n(p[0][0])} ${n(p[0][1])} C${n(p[1][0])} ${n(p[1][1])} ${n(p[2][0])} ${n(p[2][1])} ${n(p[3][0])} ${n(p[3][1])}`;
	field.push(`<path d="${path}" class="thread"/>`);
	// a light that runs along the thread now and then
	if (i % 3 !== 2) {
		const dur = n(between(3.2, 6.5));
		field.push(`<path d="${path}" pathLength="100" class="pulse${i % 2 ? ' amber' : ''}" style="animation-duration:${dur}s;animation-delay:${n(-between(0, dur))}s"/>`);
	}
	// particles strung along the thread
	for (let k = 0; k < 7; k++) {
		const [ x, y ] = cubic(p, between(0.08, 1));
		const r = n(between(0.5, 1.5));
		const dur = n(between(2.2, 5.5));
		field.push(`<circle cx="${n(x + between(-3, 3))}" cy="${n(y + between(-3, 3))}" r="${r}" class="dot${rnd() < 0.3 ? ' warm' : ''}" style="animation-duration:${dur}s;animation-delay:${n(-between(0, dur))}s"/>`);
	}
}
fieldCss.push(
	'.thread{fill:none;stroke:url(#thread);stroke-width:.8}',
	'.pulse{fill:none;stroke:' + C.coral + ';stroke-width:1.1;stroke-linecap:round;stroke-dasharray:3 97;stroke-dashoffset:100;filter:url(#soft);animation:run linear infinite}',
	'.pulse.amber{stroke:' + C.amber + '}',
	'@keyframes run{to{stroke-dashoffset:0}}',
	'.dot{fill:' + C.paper + ';opacity:.5;animation:twinkle ease-in-out infinite alternate}',
	'.dot.warm{fill:' + C.amber + '}',
	'@keyframes twinkle{from{opacity:.12}to{opacity:.75}}',
	'.field{animation:waves 2.4s cubic-bezier(.22,1,.36,1) .2s both}',
);

/* ---------- live spark: a coral core with jagged arcs flickering out of it ---------- */
const spark = { x: 262, y: 203.5 };
const bolts = [];
for (let i = 0; i < 7; i++) {
	const a = between(0, Math.PI * 2);
	const len = between(6, 11);
	let x = spark.x + Math.cos(a) * 2.5, y = spark.y + Math.sin(a) * 2.5;
	const pts = [ [ x, y ] ];
	for (let k = 1; k <= 3; k++) {
		const r = 2.5 + (len * k) / 3, j = between(-0.5, 0.5);
		pts.push([ spark.x + Math.cos(a + j) * r, spark.y + Math.sin(a + j) * r ]);
	}
	const dur = n(between(1.1, 2.6));
	bolts.push(`<polyline points="${pts.map((q) => q.map(n).join(',')).join(' ')}" class="bolt${i % 3 === 0 ? ' amber' : ''}" style="animation-duration:${dur}s;animation-delay:${n(between(0, dur))}s"/>`);
}
const sparkSvg = `<g class="spark"><circle cx="${spark.x}" cy="${spark.y}" r="6" fill="url(#core)"/>${bolts.join('')}<circle cx="${spark.x}" cy="${spark.y}" r="2.6" fill="${C.coral}"/></g>`;
const sparkCss = [
	'.bolt{fill:none;stroke:' + C.coral + ';stroke-width:.9;stroke-linejoin:round;opacity:0;animation:flick step-end infinite}',
	'.bolt.amber{stroke:' + C.amber + '}',
	'@keyframes flick{0%{opacity:0}3%{opacity:1}5%{opacity:.3}7%{opacity:1}10%,100%{opacity:0}}',
	'.spark{animation:fade .6s ease-out 1.2s both}',
];

/* ---------- the scope menu ---------- */
const SCOPE = { y0: 246, base: 274, left: 40, right: W - 40 };
const stops = [ '~/', 'whoami', 'git log', '~/projects' ];
const xs = stops.map((_, i) => n(110 + i * ((W - 220) / (stops.length - 1))));
const lSize = 12, lAdv = lSize * 0.6;
const label = (str, fill, x) => text(str, 'regular', lSize, fill, n(x - (str.length * lAdv) / 2), SCOPE.base - 16);
const scopeLabels = stops.map((s, i) => label(s, C.faint, xs[i])).join('');
const scopeActive = stops.map((s, i) => `<g class="on" style="animation-name:on${i}">${label(s, C.paper, xs[i])}</g>`).join('');
const ticks = xs.map((x) => `<rect x="${x}" y="${SCOPE.base + 7}" width="1" height="3" fill="${C.paper}" opacity=".22"/>`).join('');

// the packet: a carrier under a gaussian envelope, in four phases that flick past like a live trace
const phases = [ 0, 1, 2, 3 ].map((ph) => {
	const pts = [];
	for (let u = -46; u <= 46; u += 1.5) {
		const env = Math.exp(-((u / 12) ** 2));
		pts.push(`${n(u)} ${n(-env * 11 * Math.sin(u * 0.62 - (ph * Math.PI) / 2))}`);
	}
	return `<path d="M${pts.join(' L')}" class="ph" style="animation-delay:${n(-ph * 0.07)}s"/>`;
}).join('');

// timeline: hold under a page, then travel to the next (and from the last one back home)
const HOLD = 1.9, MOVE = 0.75, CYCLE = n(stops.length * (HOLD + MOVE));
const pc = (s) => n((s / CYCLE) * 100);
const move = [];
const ease = 'animation-timing-function:cubic-bezier(.6,0,.2,1)';
stops.forEach((_, i) => {
	const t0 = i * (HOLD + MOVE), next = xs[(i + 1) % stops.length];
	move.push(`${pc(t0)}%{transform:translate(${xs[i]}px,${SCOPE.base}px) scaleX(1);${ease}}`);
	move.push(`${pc(t0 + HOLD)}%{transform:translate(${xs[i]}px,${SCOPE.base}px) scaleX(1);${ease}}`);
	move.push(`${pc(t0 + HOLD + MOVE / 2)}%{transform:translate(${n((xs[i] + next) / 2)}px,${SCOPE.base}px) scaleX(2.2);${ease}}`);
});
move.push(`100%{transform:translate(${xs[0]}px,${SCOPE.base}px) scaleX(1)}`);
const onCss = stops.map((_, i) => {
	const a = i * (HOLD + MOVE);
	// lit while the packet rests under it; the first one also at the very end of the loop
	const frames = i === 0
		? `0%,${pc(a + HOLD)}%{opacity:1}${pc(a + HOLD + 0.2)}%,${pc(CYCLE - 0.15)}%{opacity:0}100%{opacity:1}`
		: `0%,${pc(a - 0.15)}%{opacity:0}${pc(a)}%,${pc(a + HOLD)}%{opacity:1}${pc(a + HOLD + 0.2)}%,100%{opacity:0}`;
	return `@keyframes on${i}{${frames}}`;
});
const scopeCss = [
	`@keyframes move{${move.join('')}}`,
	...onCss,
	`.packet{transform:translate(${xs[0]}px,${SCOPE.base}px);animation:move ${CYCLE}s infinite}`,
	'.packet.echo{opacity:.35;animation-delay:.07s}',
	'.packet.echo2{opacity:.15;animation-delay:.14s}',
	'.ph{fill:none;stroke:url(#packet);stroke-width:1.4;stroke-linejoin:round;opacity:0;animation:ph .28s step-end infinite}',
	'@keyframes ph{0%{opacity:1}25%,100%{opacity:0}}',
	`.on{opacity:0;animation-duration:${CYCLE}s;animation-iteration-count:infinite;animation-timing-function:linear}`,
	'.scope{animation:fade .8s ease-out .6s both}',
];
const packet = (cls) => `<g class="packet ${cls}">${phases}</g>`;
const scopeSvg = `<g class="scope">
<path d="M0 ${SCOPE.y0 + 0.5}H${W}" stroke="${C.line}"/>
<path d="M${SCOPE.left} ${SCOPE.base}H${SCOPE.right}" stroke="url(#trace)" stroke-width="1"/>
${ticks}
${scopeLabels}
${scopeActive}
<g filter="url(#glowf)">${packet('echo2')}${packet('echo')}${packet('')}</g>
</g>`;

/* ---------- assemble ---------- */
const defs = [ ...glyphs.values() ].map((g) => `<path id="${g.id}" d="${g.d}" fill="${g.fill}"/>`).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Ismet Ozkan — Full-Stack Developer &amp; AI Specialist</title>
<desc id="d">Terminal window: $ whoami — Ismet Ozkan, Full-Stack Developer &amp; AI Specialist, @ District 35 · Utrecht, NL. Beside it a field of glowing filaments; below it the site menu drawn as an oscilloscope trace, whose signal travels from ~/ to whoami, git log and ~/projects.</desc>
<style>
.k{animation:k .06s linear both}
@keyframes k{from{opacity:0}to{opacity:1}}
.fade{animation:fade .6s ease-out both}
@keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes blink{50%{opacity:0}}
${css.join('\n')}
@keyframes waves{from{opacity:0}to{opacity:1}}
${fieldCss.join('\n')}
${sparkCss.join('\n')}
${scopeCss.join('\n')}
@media (prefers-reduced-motion:reduce){.k,.fade,.field,.spark,.scope,.pulse,.dot,.bolt{animation:none}.caret{animation:none!important;opacity:0}.caret.last{opacity:1}.pulse{opacity:0}.packet{animation:none}.packet.echo,.packet.echo2{display:none}.ph{animation:none}.ph:first-child{opacity:1}.on{animation:none}.on:first-of-type{opacity:1}}
</style>
<defs>
<radialGradient id="glow" cx="78%" cy="85%" r="60%"><stop offset="0" stop-color="${C.amber}" stop-opacity=".22"/><stop offset=".55" stop-color="${C.amber}" stop-opacity=".05"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>
<linearGradient id="thread" x1="440" y1="0" x2="${W}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.amber}" stop-opacity="0"/><stop offset=".35" stop-color="${C.amber}" stop-opacity=".28"/><stop offset="1" stop-color="${C.paper}" stop-opacity=".08"/></linearGradient>
<linearGradient id="trace" x1="${SCOPE.left}" y1="0" x2="${SCOPE.right}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.paper}" stop-opacity="0"/><stop offset=".06" stop-color="${C.paper}" stop-opacity=".16"/><stop offset=".94" stop-color="${C.paper}" stop-opacity=".16"/><stop offset="1" stop-color="${C.paper}" stop-opacity="0"/></linearGradient>
<linearGradient id="packet" x1="-46" y1="0" x2="46" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.coral}" stop-opacity="0"/><stop offset=".3" stop-color="${C.coral}" stop-opacity=".9"/><stop offset=".5" stop-color="${C.hot}"/><stop offset=".7" stop-color="${C.coral}" stop-opacity=".9"/><stop offset="1" stop-color="${C.coral}" stop-opacity="0"/></linearGradient>
<radialGradient id="core"><stop offset="0" stop-color="${C.coral}" stop-opacity=".55"/><stop offset="1" stop-color="${C.coral}" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".6"/></filter>
<filter id="glowf" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="win"><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10"/></clipPath>
${defs}
</defs>
<g clip-path="url(#win)">
<rect width="${W}" height="${H}" fill="${C.ink}"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<g class="field">${field.join('')}</g>
<rect width="${W}" height="40" fill="${C.ink2}"/>
<path d="M0 40.5H${W}" stroke="${C.line}"/>
<circle cx="22" cy="20" r="5" fill="${C.amber}"/><circle cx="40" cy="20" r="5" fill="${C.faint}"/><circle cx="58" cy="20" r="5" fill="${C.faint}" opacity=".5"/>
${titleSvg}
${body.join('\n')}
${sparkSvg}
${scopeSvg}
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="none" stroke="${C.line}"/>
</svg>
`;

process.stdout.write(svg);
