import {loadFont as loadFredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as loadPirata} from '@remotion/google-fonts/PirataOne';
import {noise2D} from '@remotion/noise';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	interpolate,
	interpolateColors,
	random,
	useCurrentFrame,
} from 'remotion';

const {fontFamily: pirata} = loadPirata('normal', {
	weights: ['400'],
	subsets: ['latin'],
});
const {fontFamily: fredoka} = loadFredoka('normal', {
	weights: ['500', '600'],
	subsets: ['latin'],
});

export const KRAKEN_FPS = 24;
export const KRAKEN_DURATION = 900;

// Story beats (frames @ 24fps)
const CUT = 422; // captain cuts the grabbing tentacle
const SNAP = 764; // captain cuts the central knot

type Pt = {x: number; y: number};

const deg = Math.PI / 180;
const ease = Easing.bezier(0.45, 0, 0.25, 1);
const k = (
	f: number,
	input: number[],
	output: number[],
	easing: (t: number) => number = ease,
) =>
	interpolate(f, input, output, {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing,
	});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({
	x: lerp(a.x, b.x, t),
	y: lerp(a.y, b.y, t),
});
const add = (a: Pt, b: Pt): Pt => ({x: a.x + b.x, y: a.y + b.y});
const bez = (p: Pt[], t: number): Pt => {
	const u = 1 - t;
	return {
		x:
			u * u * u * p[0].x +
			3 * u * u * t * p[1].x +
			3 * u * t * t * p[2].x +
			t * t * t * p[3].x,
		y:
			u * u * u * p[0].y +
			3 * u * u * t * p[1].y +
			3 * u * t * t * p[2].y +
			t * t * t * p[3].y,
	};
};
const wig = (seed: string, f: number, amp: number): Pt => ({
	x: noise2D(seed, f / 70, 0) * amp,
	y: noise2D(seed, 0, f / 70) * amp,
});
const smoothPath = (pts: Pt[]) => {
	let d = `M ${pts[0].x} ${pts[0].y}`;
	for (let i = 1; i < pts.length - 1; i++) {
		const mx = (pts[i].x + pts[i + 1].x) / 2;
		const my = (pts[i].y + pts[i + 1].y) / 2;
		d += ` Q ${pts[i].x} ${pts[i].y} ${mx} ${my}`;
	}
	const last = pts[pts.length - 1];
	d += ` L ${last.x} ${last.y}`;
	return d;
};

const whirl = (f: number) => k(f, [500, 580, 820, 880], [0, 1, 1, 0]);

const shipState = (f: number) => {
	const storm = k(f, [120, 200, 800, 880], [0.5, 1, 1, 0.4]);
	const wI = whirl(f);
	const ang = k(f, [510, 830], [0, Math.PI * 2.2], Easing.inOut(Easing.quad));
	const R = k(f, [510, 620, 830], [0, 230, 170]);
	const sink = k(f, [510, 650, 830, 880], [0, 50, 50, 0]);
	const exit = k(f, [830, 900], [0, 1], Easing.in(Easing.quad));
	const ox =
		k(f, [0, 150], [480, 960], Easing.out(Easing.quad)) + R * Math.sin(ang);
	const oy =
		690 + R * 0.25 * (1 - Math.cos(ang)) + sink + Math.sin(f / 14) * 7 * storm;
	return {
		x: lerp(ox, 1580, exit),
		y: lerp(oy, 640, exit),
		rot:
			Math.sin(f / 18) * 2.4 * storm +
			k(f, [510, 600, 830, 880], [0, -8, -8, -3]) +
			Math.sin(ang * 2) * 3 * wI,
		s: k(f, [510, 650, 830, 900], [1, 0.9, 0.9, 0.95]),
		storm,
		wI,
	};
};

const toWorld = (f: number, x: number, y: number): Pt => {
	const s = shipState(f);
	const c = Math.cos(s.rot * deg);
	const sn = Math.sin(s.rot * deg);
	return {x: s.x + (x * c - y * sn) * s.s, y: s.y + (x * sn + y * c) * s.s};
};

const toShip = (f: number, p: Pt): Pt => {
	const s = shipState(f);
	const c = Math.cos(s.rot * deg);
	const sn = Math.sin(s.rot * deg);
	const dx = p.x - s.x;
	const dy = p.y - s.y;
	return {x: (dx * c + dy * sn) / s.s, y: (-dx * sn + dy * c) / s.s};
};

const krakenHead = (f: number): Pt => ({
	x: 1460 - 120 * whirl(f),
	y:
		k(f, [150, 260], [1250, 560], Easing.out(Easing.cubic)) +
		Math.sin(f / 22) * 10,
});

type TentacleSpec = {pts: Pt[]; grow: number; w0: number; w1: number};

const tentacles = (f: number): TentacleSpec[] => {
	const H = krakenHead(f);
	return [
		// T1: climbs and coils around the mast
		{
			pts: [
				{x: H.x - 300, y: 1010},
				add({x: H.x - 400, y: 700}, wig('t1a', f, 40)),
				add(toWorld(f, 170, -440), wig('t1b', f, 30)),
				toWorld(f, 26, -300),
			],
			grow: k(f, [215, 300], [0, 1]),
			w0: 64,
			w1: 26,
		},
		// T2: grips the bow
		{
			pts: [
				{x: H.x + 40, y: 1010},
				add({x: H.x + 40, y: 800}, wig('t2a', f, 30)),
				add(toWorld(f, 600, -40), wig('t2b', f, 25)),
				toWorld(f, 330, -30),
			],
			grow: k(f, [175, 250], [0, 1]),
			w0: 58,
			w1: 20,
		},
		// T3: reaches up from the port side
		{
			pts: [
				{x: 380, y: 1010},
				add({x: 230, y: 560}, wig('t3a', f, 50)),
				add(toWorld(f, -560, -280), wig('t3b', f, 40)),
				toWorld(f, -320, -25),
			],
			grow: k(f, [240, 320], [0, 1]),
			w0: 56,
			w1: 20,
		},
		// T4: snatches a sailor, gets cut
		{
			pts: [
				{x: H.x - 250, y: 1010},
				add({x: H.x - 330, y: 560}, wig('t4a', f, 30)),
				toWorld(f, 470, -330),
				toWorld(f, 185, -75),
			],
			grow: k(f, [350, 405], [0, 1]),
			w0: 52,
			w1: 18,
		},
	];
};

const FELT_PURPLE = '#8b3a8f';
const FELT_PURPLE_DARK = '#4f1d57';
const SUCKER = '#f2a7c3';

const TentacleBody: React.FC<{
	pts: Pt[];
	from: number;
	to: number;
	w0: number;
	w1: number;
	widthMul: number;
}> = ({pts, from, to, w0, w1, widthMul}) => {
	if (to - from < 0.01 || widthMul <= 0.01) {
		return null;
	}
	const N = 24;
	const samples: {p: Pt; w: number}[] = [];
	for (let i = 0; i <= N; i++) {
		const t = lerp(from, to, i / N);
		samples.push({p: bez(pts, t), w: lerp(w0, w1, t) * widthMul});
	}
	const segs = samples.slice(0, -1).map((s, i) => ({a: s, b: samples[i + 1]}));
	return (
		<g>
			{segs.map(({a, b}, i) => (
				<line
					key={`o${i}`}
					x1={a.p.x}
					y1={a.p.y}
					x2={b.p.x}
					y2={b.p.y}
					stroke={FELT_PURPLE_DARK}
					strokeWidth={a.w + 9}
					strokeLinecap="round"
				/>
			))}
			{segs.map(({a, b}, i) => (
				<line
					key={`c${i}`}
					x1={a.p.x}
					y1={a.p.y}
					x2={b.p.x}
					y2={b.p.y}
					stroke={FELT_PURPLE}
					strokeWidth={a.w}
					strokeLinecap="round"
				/>
			))}
			{samples.map((s, i) => {
				if (i % 2 === 1 || i === N) {
					return null;
				}
				const n = samples[Math.min(i + 1, N)].p;
				const dx = n.x - s.p.x;
				const dy = n.y - s.p.y;
				const len = Math.hypot(dx, dy) || 1;
				const off = s.w * 0.3;
				return (
					<circle
						key={`s${i}`}
						cx={s.p.x - (dy / len) * off}
						cy={s.p.y + (dx / len) * off}
						r={Math.max(2, s.w * 0.16)}
						fill={SUCKER}
						stroke="#a85a7c"
						strokeWidth={2}
					/>
				);
			})}
			<path
				d={smoothPath(samples.map((s) => s.p))}
				fill="none"
				stroke="#f3d9ef"
				strokeOpacity={0.55}
				strokeWidth={2.5}
				strokeDasharray="7 6"
				strokeLinecap="round"
			/>
		</g>
	);
};

const SEA = [
	{base: 600, amp: 14, len: 90, speed: 0.035, color: '#0c2443', drain: 0},
	{base: 650, amp: 16, len: 110, speed: -0.045, color: '#11365e', drain: 0},
	{base: 725, amp: 18, len: 130, speed: 0.05, color: '#164878', drain: 0},
	{base: 775, amp: 20, len: 120, speed: -0.06, color: '#1d5a8e', drain: 260},
	{base: 845, amp: 24, len: 150, speed: 0.07, color: '#2a71a6', drain: 260},
	{base: 950, amp: 26, len: 170, speed: -0.08, color: '#3a8bc1', drain: 90},
];

const SeaLayer: React.FC<{i: number; f: number; foam: boolean}> = ({
	i,
	f,
	foam,
}) => {
	const L = SEA[i];
	const {storm, wI} = shipState(f);
	const base = L.base + L.drain * wI;
	const amp = L.amp * (0.4 + storm * 0.8);
	const phase = f * L.speed + i * 1.7;
	const y = (x: number) =>
		base +
		Math.sin(x / L.len + phase) * amp +
		Math.sin(x / (L.len * 0.53) - phase * 1.3) * amp * 0.35;
	const top: Pt[] = [];
	for (let x = -1300; x <= 3220; x += 24) {
		top.push({x, y: y(x)});
	}
	const body = `M -1300 2400 ${top.map((p) => `L ${p.x} ${p.y}`).join(' ')} L 3220 2400 Z`;
	const stitch = top.map((p) => `${p.x},${p.y + 13}`).join(' ');
	const foamPts: Pt[] = [];
	if (foam) {
		for (let x = -1300; x <= 3220; x += 64) {
			if (Math.sin(x / L.len + phase) > 0.55) {
				foamPts.push({x, y: y(x) - 4});
			}
		}
	}
	return (
		<g>
			<path
				d={body}
				fill={L.color}
				stroke="#081a30"
				strokeWidth={4}
				filter="url(#felt)"
			/>
			<polyline
				points={stitch}
				fill="none"
				stroke="#cfe3f5"
				strokeOpacity={0.45}
				strokeWidth={2.5}
				strokeDasharray="9 7"
			/>
			{foamPts.map((p, j) => (
				<g key={j} filter="url(#felt)">
					<circle cx={p.x - 10} cy={p.y + 2} r={8} fill="#f7f3ea" />
					<circle cx={p.x + 2} cy={p.y - 3} r={11} fill="#ffffff" />
					<circle cx={p.x + 14} cy={p.y + 3} r={7} fill="#eef2f6" />
				</g>
			))}
		</g>
	);
};

const Whirlpool: React.FC<{f: number}> = ({f}) => {
	const wI = whirl(f);
	if (wI <= 0.01) {
		return null;
	}
	const N = 9;
	const colors = ['#0f3358', '#1b5486', '#2b6fa6', '#4a90c2'];
	const rings = new Array(N)
		.fill(0)
		.map((_, i) => i)
		.reverse();
	return (
		<g opacity={Math.min(1, wI * 1.4)} filter="url(#felt)">
			{rings.map((i) => {
				const rx = (110 + i * 95) * (0.3 + 0.7 * wI);
				const ry = rx * 0.32;
				const cy = 800 + ((N - 1 - i) / (N - 1)) * 70 * wI;
				const off = -f * (6 + (N - i) * 2.2);
				return (
					<g key={i}>
						<ellipse
							cx={960}
							cy={cy}
							rx={rx}
							ry={ry}
							fill="none"
							stroke="#0a2440"
							strokeWidth={46}
						/>
						<ellipse
							cx={960}
							cy={cy}
							rx={rx}
							ry={ry}
							fill="none"
							stroke={colors[i % colors.length]}
							strokeWidth={40}
							strokeDasharray="110 24"
							strokeDashoffset={off}
						/>
						<ellipse
							cx={960}
							cy={cy}
							rx={rx}
							ry={ry}
							fill="none"
							stroke="#d6ecff"
							strokeOpacity={0.5}
							strokeWidth={2.5}
							strokeDasharray="8 7"
							strokeDashoffset={off * 0.6}
						/>
					</g>
				);
			})}
			<ellipse cx={960} cy={870} rx={70 * wI} ry={22 * wI} fill="#050f1f" />
		</g>
	);
};

const KrakenHead: React.FC<{f: number; h: number; unravel: number}> = ({
	f,
	h,
	unravel,
}) => {
	const H = krakenHead(f);
	if (H.y > 1150 || unravel >= 1) {
		return null;
	}
	const ship = shipState(f);
	const look = Math.max(-1, Math.min(1, (ship.x - H.x) / 500));
	const angry = k(f, [300, 330], [0, 1]);
	const blink = h % 37 === 0 ? 0.15 : 1;
	return (
		<g
			transform={`translate(${H.x} ${H.y}) scale(${1 - unravel * 0.3} ${1 - unravel * 0.7})`}
			opacity={1 - unravel}
		>
			<g filter="url(#felt)">
				<path
					d="M -230 260 C -270 -120 -130 -340 0 -340 C 130 -340 270 -120 230 260 Z"
					fill={FELT_PURPLE}
					stroke={FELT_PURPLE_DARK}
					strokeWidth={9}
				/>
				{[
					[-120, -170, 28],
					[90, -220, 22],
					[150, -80, 30],
					[-160, -40, 18],
					[20, -280, 16],
				].map(([x, y, r], i) => (
					<circle key={i} cx={x} cy={y} r={r} fill="#a957ad" />
				))}
			</g>
			<path
				d="M -200 240 C -238 -100 -115 -305 0 -305 C 115 -305 238 -100 200 240"
				fill="none"
				stroke="#f3d9ef"
				strokeOpacity={0.5}
				strokeWidth={3}
				strokeDasharray="10 8"
			/>
			{[-1, 1].map((side) => (
				<g key={side} transform={`translate(${side * 92} 30)`}>
					<circle r={64} fill="#f4efe4" stroke="#3b1640" strokeWidth={6} />
					<g transform={`translate(${look * 16} 4) scale(1 ${blink})`}>
						<circle r={38} fill="#1f1a24" />
						{[
							[-9, -9],
							[9, -9],
							[-9, 9],
							[9, 9],
						].map(([x, y], i) => (
							<circle key={i} cx={x} cy={y} r={4.5} fill="#5a5160" />
						))}
						<circle cx={-14} cy={-18} r={7} fill="#ffffff" opacity={0.7} />
					</g>
					<path
						d={`M ${-58 * side} ${-80 + angry * 6} L ${50 * side} ${-62 + angry * 22}`}
						stroke="#3b1640"
						strokeWidth={14}
						strokeLinecap="round"
					/>
				</g>
			))}
		</g>
	);
};

type Cap = {
	hip: Pt | null;
	rope: {pivot: Pt; end: Pt; theta: number} | null;
	sabre: number;
	armUp: number;
	legs: number;
	squash: number;
};

const capState = (f: number): Cap => {
	const swing = (pivot: Pt, theta: number, sabre: number, L: number): Cap => ({
		hip: null,
		rope: {
			pivot,
			end: {
				x: pivot.x + L * Math.sin(theta * deg),
				y: pivot.y + L * Math.cos(theta * deg),
			},
			theta,
		},
		sabre,
		armUp: 1,
		legs: theta * 0.35,
		squash: 0,
	});
	if (f < 345) {
		const crouch = k(f, [330, 345], [0, 8]);
		return {
			hip: {x: -275, y: -122 + crouch + Math.sin(f / 6) * 1.5},
			rope: null,
			sabre: f < 150 ? -60 : -25,
			armUp: f < 150 ? 0 : 0.55,
			legs: 0,
			squash: crouch / 8,
		};
	}
	if (f < 460) {
		return swing(
			{x: 0, y: -470},
			k(f, [345, 420, 460], [-50, 52, -6]),
			k(f, [345, 410, 414, 426], [160, 170, -80, 40]),
			300,
		);
	}
	if (f < 690) {
		const land = k(f, [460, 474], [0, 1]);
		const from = {
			x: 300 * Math.sin(-6 * deg) + 14,
			y: -470 + 300 * Math.cos(-6 * deg) + 95,
		};
		return {
			hip: {
				x: lerp(from.x, -60, land),
				y: lerp(from.y, -52, land) - Math.sin(land * Math.PI) * 20,
			},
			rope: null,
			sabre: f < 510 ? -95 : -20 + Math.sin(f / 10) * 6,
			armUp: f < 510 ? 0.9 : 0.2,
			legs: 0,
			squash: k(f, [472, 476, 484], [0, 1, 0]),
		};
	}
	if (f < SNAP) {
		const crouch = k(f, [690, 725], [0, 10]);
		const leap = k(f, [725, 756], [0, 1], Easing.out(Easing.quad));
		return {
			hip: {
				x: lerp(-60, -70, leap),
				y: lerp(-52 + crouch, -245, leap) - Math.sin(leap * Math.PI) * 40,
			},
			rope: null,
			sabre: k(f, [690, 750, 756, 764], [-20, -140, -140, 35]),
			armUp: leap,
			legs: leap * 20,
			squash: f < 725 ? crouch / 10 : 0,
		};
	}
	if (f < 840) {
		return swing(
			{x: -200, y: -470},
			k(f, [SNAP, 800, 840], [48, -22, 0]),
			k(f, [SNAP, 780], [35, -60]),
			230,
		);
	}
	const drop = k(f, [840, 852], [0, 1]);
	return {
		hip: {x: lerp(-186, -170, drop), y: lerp(-145, -52, drop)},
		rope: null,
		sabre: -95,
		armUp: 1,
		legs: 0,
		squash: k(f, [850, 854, 862], [0, 1, 0]),
	};
};

const Captain: React.FC<{f: number}> = ({f}) => {
	const c = capState(f);
	const transform = c.rope
		? `translate(${c.rope.end.x} ${c.rope.end.y}) rotate(${-c.rope.theta * 0.7}) translate(14 95)`
		: `translate(${c.hip!.x} ${c.hip!.y + c.squash * 6}) scale(${1 + c.squash * 0.12} ${1 - c.squash * 0.15})`;
	const ropeHand = lerpPt({x: -32, y: -8}, {x: -14, y: -95}, c.armUp);
	const sh = {x: 20, y: -44};
	const sabreHand = {
		x: sh.x + 30 * Math.cos(c.sabre * deg),
		y: sh.y + 30 * Math.sin(c.sabre * deg),
	};
	return (
		<g>
			{c.rope ? (
				<line
					x1={c.rope.pivot.x}
					y1={c.rope.pivot.y}
					x2={c.rope.end.x}
					y2={c.rope.end.y}
					stroke="#e3c48a"
					strokeWidth={6}
					strokeDasharray="8 3"
					strokeLinecap="round"
				/>
			) : null}
			<g transform={transform}>
				<g transform={`rotate(${c.legs} 0 0)`}>
					<rect x={-15} y={-2} width={12} height={32} rx={5} fill="#2b2f4a" />
					<rect x={-18} y={26} width={17} height={15} rx={5} fill="#1c1c1c" />
				</g>
				<g transform={`rotate(${-c.legs * 0.6} 0 0)`}>
					<rect x={3} y={-2} width={12} height={32} rx={5} fill="#2b2f4a" />
					<rect x={2} y={26} width={17} height={15} rx={5} fill="#1c1c1c" />
				</g>
				<path
					d="M 18 -64 Q 34 -46 28 -30"
					stroke="#e8762b"
					strokeWidth={9}
					strokeDasharray="6 2"
					strokeLinecap="round"
					fill="none"
				/>
				<path
					d="M -26 -50 Q 0 -58 26 -50 L 30 6 Q 34 18 22 22 L 8 10 L -8 10 L -22 22 Q -34 18 -30 6 Z"
					fill="#c0392b"
					stroke="#6e1a14"
					strokeWidth={3}
				/>
				<path
					d="M -26 -50 Q 0 -58 26 -50 L 30 6 Q 34 18 22 22 L 8 10 L -8 10 L -22 22 Q -34 18 -30 6 Z"
					fill="url(#knit)"
				/>
				<path
					d="M -9 -53 L -4 6 M 9 -53 L 4 6"
					stroke="#f2c14e"
					strokeWidth={2.5}
					strokeDasharray="4 3"
				/>
				<rect x={-30} y={-9} width={60} height={8} fill="#5b3a1e" />
				<rect
					x={-6}
					y={-10}
					width={12}
					height={10}
					fill="none"
					stroke="#f2c14e"
					strokeWidth={2.5}
				/>
				<line
					x1={-20}
					y1={-44}
					x2={ropeHand.x}
					y2={ropeHand.y}
					stroke="#a8301f"
					strokeWidth={11}
					strokeLinecap="round"
				/>
				<circle cx={ropeHand.x} cy={ropeHand.y} r={6} fill="#f1c39b" />
				{[
					[-20, -84],
					[20, -84],
					[-23, -68],
					[23, -68],
				].map(([x, y], i) => (
					<circle
						key={i}
						cx={x}
						cy={y}
						r={9}
						fill="#f08a3c"
						stroke="#c75a1c"
						strokeWidth={2}
					/>
				))}
				<circle
					cx={0}
					cy={-74}
					r={22}
					fill="#f1c39b"
					stroke="#b5835c"
					strokeWidth={2.5}
				/>
				<circle cx={0} cy={-74} r={22} fill="url(#knit)" opacity={0.6} />
				<circle cx={-13} cy={-67} r={4} fill="#f29a9a" opacity={0.8} />
				<circle cx={13} cy={-67} r={4} fill="#f29a9a" opacity={0.8} />
				<circle cx={-8} cy={-76} r={3.6} fill="#1d1d1d" />
				<circle cx={8} cy={-76} r={3.6} fill="#1d1d1d" />
				<circle cx={-7} cy={-77} r={1.2} fill="#ffffff" />
				<circle cx={9} cy={-77} r={1.2} fill="#ffffff" />
				<path
					d="M -7 -66 Q 0 -60 7 -66"
					stroke="#8a3b2b"
					strokeWidth={2}
					fill="none"
					strokeDasharray="3 2"
				/>
				<path
					d="M -36 -88 Q 0 -104 36 -88 Q 0 -96 -36 -88 Z"
					fill="#222"
					stroke="#111"
					strokeWidth={2}
				/>
				<path d="M -22 -92 Q 0 -130 22 -92 Z" fill="#2a2a2a" />
				<path
					d="M -32 -89 Q 0 -101 32 -89"
					stroke="#f2c14e"
					strokeWidth={2}
					fill="none"
					strokeDasharray="4 3"
				/>
				<path
					d="M -4 -110 L 4 -102 M 4 -110 L -4 -102"
					stroke="#f4efe4"
					strokeWidth={2.5}
				/>
				<line
					x1={sh.x}
					y1={sh.y}
					x2={sabreHand.x}
					y2={sabreHand.y}
					stroke="#a8301f"
					strokeWidth={11}
					strokeLinecap="round"
				/>
				<g
					transform={`translate(${sabreHand.x} ${sabreHand.y}) rotate(${c.sabre})`}
				>
					<rect x={-13} y={-3} width={13} height={6} fill="#5b3a1e" />
					<path
						d="M 0 -3 L 62 -6 Q 75 -4 77 2 L 0 3 Z"
						fill="#d9dde3"
						stroke="#6b7380"
						strokeWidth={2}
					/>
					<line
						x1={8}
						y1={-2}
						x2={56}
						y2={-4}
						stroke="#ffffff"
						strokeWidth={1.5}
					/>
					<path
						d="M -1 -10 Q 9 0 -1 10"
						stroke="#f2c14e"
						strokeWidth={4}
						fill="none"
					/>
				</g>
				<circle cx={sabreHand.x} cy={sabreHand.y} r={6} fill="#f1c39b" />
			</g>
		</g>
	);
};

const SAILORS = [
	{
		x: -165,
		body: '#3f7f7a',
		stripe: '#e9e1cf',
		skin: '#e9c29a',
		hat: 'beanie',
		hatColor: '#d9a441',
		s: 1,
	},
	{
		x: -108,
		body: '#7a4b7e',
		stripe: '#f0c9a0',
		skin: '#8d5a3b',
		hat: 'bandana',
		hatColor: '#c0392b',
		s: 0.86,
	},
	{
		x: 95,
		body: '#d9a441',
		stripe: '#2b4f81',
		skin: '#f3d6b8',
		hat: 'cap',
		hatColor: '#f4efe4',
		s: 1.12,
	},
	{
		x: 185,
		body: '#2b4f81',
		stripe: '#f4efe4',
		skin: '#b07a52',
		hat: 'beanie',
		hatColor: '#43aa8b',
		s: 0.94,
	},
] as const;

type Pose = 'work' | 'panic' | 'cheer' | 'pull';

const sailorPose = (f: number, idx: number): Pose => {
	if (f < 170) {
		return idx % 2 === 0 ? 'pull' : 'work';
	}
	if (f < 430) {
		return 'panic';
	}
	if (f < 510) {
		return 'cheer';
	}
	if (f < SNAP + 20) {
		return idx === 1 ? 'panic' : 'pull';
	}
	return 'cheer';
};

const Sailor: React.FC<{f: number; h: number; idx: number}> = ({f, h, idx}) => {
	const S = SAILORS[idx];
	const pose = sailorPose(f, idx);
	const lift =
		idx === 3 ? k(f, [395, 418, CUT, CUT + 10], [0, 1, 1, 0]) * 40 : 0;
	const shake = (random(`sh${idx}-${h}`) - 0.5) * 2;
	const bounce = pose === 'cheer' ? -Math.abs(Math.sin(f / 5 + idx)) * 10 : 0;
	const lean =
		pose === 'pull' ? (S.x < 0 ? -12 : 12) : shake * (pose === 'panic' ? 4 : 0);
	const toMast = S.x < 0 ? -20 : -160;
	const arms: [number, number] =
		pose === 'work'
			? [-120 + Math.sin(f / 4) * 25, 70]
			: pose === 'panic'
				? [-115 + shake * 15, -65 - shake * 15]
				: pose === 'cheer'
					? [-130, -50]
					: [toMast + 10, toMast - 10];
	const hand = (a: number, sx: number): Pt => ({
		x: sx + 26 * Math.cos(a * deg),
		y: -52 + 26 * Math.sin(a * deg),
	});
	const hands = [hand(arms[0], -16), hand(arms[1], 16)];
	return (
		<g transform={`translate(${S.x} ${-10 - lift + bounce})`}>
			<g transform={`rotate(${lean} 0 0) scale(${S.s})`}>
				<defs>
					<clipPath id={`kk-sailor-${idx}`}>
						<ellipse cx={0} cy={-38} rx={22} ry={28} />
					</clipPath>
				</defs>
				<rect x={-13} y={-16} width={10} height={16} rx={4} fill="#3a2a22" />
				<rect x={3} y={-16} width={10} height={16} rx={4} fill="#3a2a22" />
				<ellipse cx={0} cy={-38} rx={22} ry={28} fill={S.body} />
				<g clipPath={`url(#kk-sailor-${idx})`}>
					{[0, 1, 2, 3, 4, 5].map((r) => (
						<rect
							key={r}
							x={-24}
							y={-64 + r * 10}
							width={48}
							height={4.5}
							fill={S.stripe}
						/>
					))}
				</g>
				<ellipse
					cx={0}
					cy={-38}
					rx={22}
					ry={28}
					fill="none"
					stroke="#2a1d16"
					strokeWidth={2.5}
				/>
				{hands.map((p, i) => (
					<g key={i}>
						<line
							x1={i === 0 ? -16 : 16}
							y1={-52}
							x2={p.x}
							y2={p.y}
							stroke={S.body}
							strokeWidth={9}
							strokeLinecap="round"
						/>
						<circle cx={p.x} cy={p.y} r={5} fill={S.skin} />
					</g>
				))}
				<circle
					cx={0}
					cy={-82}
					r={18}
					fill={S.skin}
					stroke="#5b3a28"
					strokeWidth={2.5}
				/>
				<circle cx={-7} cy={-84} r={4 + (idx % 2)} fill="#1d1d1d" />
				<circle cx={-8} cy={-85} r={1.2} fill="#ffffff" />
				<path
					d="M 4 -88 L 11 -81 M 11 -88 L 4 -81"
					stroke="#1d1d1d"
					strokeWidth={2.5}
				/>
				<path
					d={
						pose === 'panic'
							? 'M -5 -72 Q 0 -77 5 -72'
							: 'M -6 -74 Q 0 -69 6 -74'
					}
					stroke="#5b2a1a"
					strokeWidth={2}
					fill="none"
				/>
				{S.hat === 'beanie' ? (
					<g>
						<path
							d="M -18 -88 Q 0 -114 18 -88 Z"
							fill={S.hatColor}
							stroke="#2a1d16"
							strokeWidth={2}
						/>
						<rect
							x={-19}
							y={-92}
							width={38}
							height={6}
							rx={3}
							fill={S.hatColor}
							stroke="#2a1d16"
							strokeWidth={1.5}
						/>
						<circle cx={0} cy={-108} r={6} fill="#f4efe4" />
					</g>
				) : S.hat === 'bandana' ? (
					<g>
						<path
							d="M -19 -86 Q 0 -110 19 -86 Z"
							fill={S.hatColor}
							stroke="#2a1d16"
							strokeWidth={2}
						/>
						<path d="M 17 -88 L 28 -84 L 22 -78 Z" fill={S.hatColor} />
						<circle cx={-6} cy={-96} r={2} fill="#f4efe4" />
						<circle cx={6} cy={-94} r={2} fill="#f4efe4" />
					</g>
				) : (
					<g>
						<rect
							x={-17}
							y={-104}
							width={34}
							height={14}
							rx={4}
							fill={S.hatColor}
							stroke="#2a1d16"
							strokeWidth={2}
						/>
						<rect x={-17} y={-95} width={34} height={5} fill="#2b4f81" />
					</g>
				)}
			</g>
			{pose === 'pull' ? (
				<line
					x1={(hands[0].x + hands[1].x) / 2}
					y1={(hands[0].y + hands[1].y) / 2}
					x2={-S.x}
					y2={-290 + 10 + lift - bounce}
					stroke="#e3c48a"
					strokeWidth={4}
					strokeDasharray="8 3"
				/>
			) : null}
		</g>
	);
};

const PATCHES: [number, number, number, number, string, number][] = [
	[-360, -20, 200, 80, '#b5543a', -3],
	[-170, -20, 180, 70, '#d9a441', 2],
	[0, -20, 190, 75, '#3f7f7a', -2],
	[180, -20, 200, 80, '#7a4b7e', 3],
	[-330, 50, 250, 90, '#8f5a3a', 2],
	[-90, 45, 230, 90, '#c96f4a', -2],
	[130, 48, 240, 90, '#5c7f4f', 1],
];

const SAIL_PATCHES = ['#efe3c6', '#e3c9a0', '#f3ead6', '#d8b98a'];
const THREAD_COLORS = [
	'#e63946',
	'#ff9f1c',
	'#f4a261',
	'#e9c46a',
	'#90be6d',
	'#43aa8b',
	'#2a9d8f',
	'#277da1',
	'#9b5de5',
	'#f15bb5',
];
const THREADS = 170;

const ThreadSail: React.FC<{f: number}> = ({f}) => {
	if (f < SNAP) {
		return null;
	}
	const knot = {x: 0, y: -268};
	const tSnap = tentacles(SNAP);
	const backing = k(f, [815, 850], [0, 0.85]);
	return (
		<g>
			<path
				d="M -280 -500 L 280 -500 Q 300 -300 285 -110 Q 0 -80 -285 -110 Q -300 -300 -280 -500 Z"
				fill="#f6ecd8"
				opacity={backing}
				filter="url(#felt)"
			/>
			{new Array(THREADS).fill(0).map((_, i) => {
				const row = i / (THREADS - 1);
				const delay = random(`kk-d${i}`) * 34;
				const e = k(f, [SNAP + 4 + delay, SNAP + 46 + delay], [0, 1]);
				const fromTentacle = random(`kk-o${i}`) > 0.45;
				const origin = fromTentacle
					? toShip(
							f,
							bez(
								tSnap[Math.floor(random(`kk-t${i}`) * 4)].pts,
								0.35 + random(`kk-u${i}`) * 0.6,
							),
						)
					: knot;
				const a0 = random(`kk-a${i}`) * Math.PI * 2;
				const spread = 50 + random(`kk-r${i}`) * 90;
				const widthMul = lerp(0.82, 1, row);
				const pts: Pt[] = [];
				for (let j = 0; j <= 8; j++) {
					const u = j / 8;
					const target = {
						x: (-280 + 560 * u) * widthMul,
						y:
							-495 + row * 385 + 30 * Math.sin(Math.PI * u) * (0.4 + row * 0.6),
					};
					const ang = a0 + u * 7;
					const rad = 8 + u * spread;
					const source = {
						x: origin.x + Math.cos(ang) * rad,
						y: origin.y + Math.sin(ang) * rad,
					};
					const wob = (1 - e) * 30 + Math.sin(Math.PI * e) * 45;
					pts.push(
						add(lerpPt(source, target, e), {
							x: noise2D(`kk-wx${i}`, u * 2, f / 18) * wob,
							y: noise2D(`kk-wy${i}`, u * 2, f / 18) * wob,
						}),
					);
				}
				const ci =
					(Math.floor(row * 10) + (random(`kk-c${i}`) < 0.2 ? 1 : 0)) % 10;
				return (
					<path
						key={i}
						d={smoothPath(pts)}
						fill="none"
						stroke={THREAD_COLORS[ci]}
						strokeWidth={3.6}
						strokeLinecap="round"
						opacity={k(f, [SNAP, SNAP + 6], [0, 1])}
					/>
				);
			})}
			<rect
				x={-295}
				y={-512}
				width={590}
				height={12}
				rx={5}
				fill="#8a5a34"
				stroke="#4a2d18"
				strokeWidth={3}
				opacity={k(f, [SNAP + 20, SNAP + 40], [0, 1])}
			/>
			<path
				d="M -280 -500 L 280 -500 Q 300 -300 285 -110 Q 0 -80 -285 -110 Q -300 -300 -280 -500 Z"
				fill="none"
				stroke="#7a4b2a"
				strokeWidth={3}
				strokeDasharray="10 7"
				opacity={backing}
			/>
		</g>
	);
};

const Ship: React.FC<{f: number; h: number}> = ({f, h}) => {
	const s = shipState(f);
	const wind = Math.sin(f / 9) * 8 * s.storm;
	const oldSail = k(f, [SNAP, SNAP + 30], [1, 0]);
	const coil = k(f, [292, 314], [0, 1]) * k(f, [SNAP, SNAP + 8], [1, 0]);
	const lanternFlicker = 0.75 + 0.25 * noise2D('lantern', f / 6, 0);
	const sailPath = `M -165 -425 L 165 -425 Q ${190 + wind} -300 155 -165 Q 0 ${-140 + wind} -155 -165 Q ${-188 - wind * 0.3} -300 -165 -425 Z`;
	return (
		<g transform={`translate(${s.x} ${s.y}) rotate(${s.rot}) scale(${s.s})`}>
			<defs>
				<clipPath id="kk-hull">
					<path d="M -345 -12 L 340 -12 L 300 82 Q 0 140 -295 82 Z" />
				</clipPath>
				<clipPath id="kk-sail">
					<path d={sailPath} />
				</clipPath>
			</defs>
			<line
				x1={0}
				y1={-500}
				x2={450}
				y2={-62}
				stroke="#e8d7b0"
				strokeWidth={3}
				strokeDasharray="10 4"
			/>
			<line
				x1={0}
				y1={-500}
				x2={-340}
				y2={-84}
				stroke="#e8d7b0"
				strokeWidth={3}
				strokeDasharray="10 4"
			/>
			<g filter="url(#felt)">
				<rect
					x={-11}
					y={-525}
					width={22}
					height={515}
					fill="#8a5a34"
					stroke="#4a2d18"
					strokeWidth={3}
				/>
				<path
					d="M -3 -500 L -3 -40 M 4 -460 L 4 -60"
					stroke="#6b4325"
					strokeWidth={2}
				/>
				<path
					d={`M 0 -560 Q 45 ${-566 + wind} 90 ${-550 + wind * 0.5} L 0 -532 Z`}
					fill="#e63946"
					stroke="#7d1a22"
					strokeWidth={2}
				/>
				<line
					x1={0}
					y1={-525}
					x2={0}
					y2={-562}
					stroke="#4a2d18"
					strokeWidth={4}
				/>
			</g>
			<g opacity={oldSail}>
				<rect
					x={-178}
					y={-436}
					width={356}
					height={11}
					rx={5}
					fill="#8a5a34"
					stroke="#4a2d18"
					strokeWidth={3}
				/>
				<g clipPath="url(#kk-sail)" filter="url(#felt)">
					{[0, 1, 2].map((r) =>
						[0, 1, 2].map((c) => (
							<rect
								key={`${r}-${c}`}
								x={-200 + c * 135}
								y={-430 + r * 95}
								width={140}
								height={100}
								fill={SAIL_PATCHES[(r * 3 + c) % SAIL_PATCHES.length]}
							/>
						)),
					)}
				</g>
				<g clipPath="url(#kk-sail)">
					<path
						d="M -65 -430 L -65 -140 M 70 -430 L 70 -140 M -200 -335 L 200 -335 M -200 -240 L 200 -240"
						stroke="#8a6a44"
						strokeWidth={2.5}
						strokeDasharray="7 5"
					/>
				</g>
				<path d={sailPath} fill="none" stroke="#6b4b2a" strokeWidth={3} />
				<g transform="translate(0 -300)">
					<circle
						r={34}
						fill="#2b4f81"
						stroke="#f4efe4"
						strokeWidth={3}
						strokeDasharray="5 3"
					/>
					<path
						d="M 0 -20 L 0 18 M -12 -10 L 12 -10 M -16 6 Q 0 26 16 6"
						stroke="#f4efe4"
						strokeWidth={4}
						fill="none"
						strokeLinecap="round"
					/>
					<circle
						cx={0}
						cy={-22}
						r={4}
						fill="none"
						stroke="#f4efe4"
						strokeWidth={3}
					/>
				</g>
			</g>
			<ThreadSail f={f} />
			<g filter="url(#felt)">
				<line
					x1={300}
					y1={-30}
					x2={455}
					y2={-66}
					stroke="#7a4a2a"
					strokeWidth={11}
					strokeLinecap="round"
				/>
				<path
					d="M -345 -12 L 340 -12 L 300 82 Q 0 140 -295 82 Z"
					fill="#6b4325"
					stroke="#3a2416"
					strokeWidth={6}
				/>
				<g clipPath="url(#kk-hull)">
					{PATCHES.map(([x, y, w, hh, color, r], i) => (
						<g key={i} transform={`rotate(${r} ${x + w / 2} ${y + hh / 2})`}>
							<rect x={x} y={y} width={w} height={hh} fill={color} />
							<rect
								x={x + 6}
								y={y + 6}
								width={w - 12}
								height={hh - 12}
								fill="none"
								stroke="#f4e6c8"
								strokeOpacity={0.7}
								strokeWidth={2.5}
								strokeDasharray="7 5"
							/>
						</g>
					))}
				</g>
				<path
					d="M -345 -12 L 340 -12 L 300 82 Q 0 140 -295 82 Z"
					fill="none"
					stroke="#3a2416"
					strokeWidth={6}
				/>
				<rect
					x={-345}
					y={-80}
					width={140}
					height={70}
					fill="#8a5a3a"
					stroke="#3a2416"
					strokeWidth={5}
				/>
				<rect x={-350} y={-88} width={150} height={10} rx={4} fill="#5b3a1e" />
				<rect
					x={-312}
					y={-64}
					width={34}
					height={30}
					fill="#ffd27a"
					opacity={0.6 + lanternFlicker * 0.4}
					stroke="#3a2416"
					strokeWidth={3}
				/>
				<path
					d="M -295 -64 L -295 -34 M -312 -49 L -278 -49"
					stroke="#3a2416"
					strokeWidth={2.5}
				/>
			</g>
			<line
				x1={-345}
				y1={-20}
				x2={340}
				y2={-20}
				stroke="#4a2d18"
				strokeWidth={5}
			/>
			{[-180, -60, 60, 180, 300].map((x) => (
				<line
					key={x}
					x1={x}
					y1={-34}
					x2={x}
					y2={-14}
					stroke="#4a2d18"
					strokeWidth={5}
				/>
			))}
			<line
				x1={-200}
				y1={-34}
				x2={330}
				y2={-34}
				stroke="#7a4a2a"
				strokeWidth={6}
			/>
			{[-170, -50, 70, 190].map((x) => (
				<g key={x} transform={`translate(${x} 40)`}>
					<circle r={16} fill="#e8d9b5" stroke="#3a2416" strokeWidth={3} />
					{[
						[-4, -4],
						[4, -4],
						[-4, 4],
						[4, 4],
					].map(([dx, dy], i) => (
						<circle key={i} cx={dx} cy={dy} r={2.2} fill="#6b5a3a" />
					))}
				</g>
			))}
			<line
				x1={-338}
				y1={-88}
				x2={-338}
				y2={-150}
				stroke="#4a2d18"
				strokeWidth={5}
			/>
			<line
				x1={-338}
				y1={-150}
				x2={-370}
				y2={-150}
				stroke="#4a2d18"
				strokeWidth={4}
			/>
			<g transform={`translate(-370 ${-132 + Math.sin(f / 7) * 2})`}>
				<line
					x1={0}
					y1={-18}
					x2={0}
					y2={-10}
					stroke="#4a2d18"
					strokeWidth={3}
				/>
				<rect
					x={-12}
					y={-10}
					width={24}
					height={32}
					rx={4}
					fill="#ffcf6b"
					opacity={0.65 + lanternFlicker * 0.35}
				/>
				<rect
					x={-12}
					y={-10}
					width={24}
					height={32}
					rx={4}
					fill="none"
					stroke="#b8862b"
					strokeWidth={3}
				/>
				<path d="M -12 6 L 12 6" stroke="#b8862b" strokeWidth={2} />
			</g>
			{SAILORS.map((_, i) => (
				<Sailor key={i} f={f} h={h} idx={i} />
			))}
			{coil > 0 ? (
				<g transform={`translate(0 -290) scale(${coil}) translate(0 290)`}>
					{[-335, -300, -232].map((y, i) => (
						<g key={y}>
							<path
								d={`M -34 ${y - 6} Q 0 ${y + 16} 34 ${y - 6}`}
								fill="none"
								stroke={FELT_PURPLE_DARK}
								strokeWidth={30}
								strokeLinecap="round"
							/>
							<path
								d={`M -34 ${y - 6} Q 0 ${y + 16} 34 ${y - 6}`}
								fill="none"
								stroke={FELT_PURPLE}
								strokeWidth={22}
								strokeLinecap="round"
							/>
							<circle cx={-12 + i * 8} cy={y + 6} r={4} fill={SUCKER} />
						</g>
					))}
					<g filter="url(#felt)">
						{[
							[-18, -275, 24],
							[16, -280, 22],
							[0, -258, 26],
							[-6, -284, 18],
						].map(([x, y, r], i) => (
							<circle
								key={i}
								cx={x}
								cy={y}
								r={r}
								fill={i % 2 ? '#9c46a0' : FELT_PURPLE}
								stroke={FELT_PURPLE_DARK}
								strokeWidth={4}
							/>
						))}
					</g>
					<path
						d="M -30 -290 Q 0 -250 30 -276 M -28 -260 Q 2 -300 28 -252 M -10 -296 Q 18 -270 -4 -240"
						fill="none"
						stroke="#f3d9ef"
						strokeWidth={3}
						strokeDasharray="6 4"
						opacity={0.7}
					/>
				</g>
			) : null}
			<Captain f={f} />
		</g>
	);
};

const Swoosh: React.FC<{at: Pt; f: number; f0: number; angle: number}> = ({
	at,
	f,
	f0,
	angle,
}) => {
	const p = (f - f0) / 12;
	if (p < 0 || p > 1) {
		return null;
	}
	return (
		<g
			transform={`translate(${at.x} ${at.y}) rotate(${angle}) scale(${0.7 + p * 0.8})`}
			opacity={1 - p}
		>
			<path d="M -80 -50 Q 50 -40 80 60 Q 25 -12 -80 -50 Z" fill="#ffffff" />
			<path
				d="M -60 -30 Q 30 -22 55 40"
				stroke="#fff6c2"
				strokeWidth={3}
				fill="none"
			/>
		</g>
	);
};

const Bits: React.FC<{
	at: Pt;
	f: number;
	f0: number;
	seed: string;
	count: number;
	spread: number;
}> = ({at, f, f0, seed, count, spread}) => {
	const t = f - f0;
	if (t < 0 || t > 40) {
		return null;
	}
	return (
		<g opacity={k(t, [24, 40], [1, 0])}>
			{new Array(count).fill(0).map((_, i) => {
				const a = random(`${seed}a${i}`) * Math.PI * 2;
				const v = (0.4 + random(`${seed}v${i}`)) * spread;
				const x = at.x + Math.cos(a) * v * t;
				const y = at.y + Math.sin(a) * v * t + 0.35 * t * t;
				const spin = random(`${seed}s${i}`) * 360 + t * 20;
				return (
					<path
						key={i}
						transform={`translate(${x} ${y}) rotate(${spin})`}
						d="M -9 0 Q -4 -6 0 0 Q 4 6 9 0"
						stroke={i % 3 === 0 ? FELT_PURPLE : THREAD_COLORS[i % 10]}
						strokeWidth={3.5}
						fill="none"
						strokeLinecap="round"
					/>
				);
			})}
		</g>
	);
};

const CLOUDS: {x: number; y: number; s: number; speed: number}[] = [
	{x: 200, y: 160, s: 1.2, speed: 0.5},
	{x: 760, y: 90, s: 0.9, speed: 0.35},
	{x: 1250, y: 200, s: 1.4, speed: 0.6},
	{x: 1800, y: 110, s: 1, speed: 0.4},
	{x: -350, y: 260, s: 1.1, speed: 0.45},
	{x: 2400, y: 240, s: 1.3, speed: 0.55},
	{x: 500, y: 330, s: 0.8, speed: 0.7},
];
const PUFFS = [
	[-90, 10, 55],
	[-30, -25, 70],
	[45, -15, 62],
	[100, 15, 48],
	[0, 25, 60],
];

const LIGHTNING = [196, 268, 548, 640];

export const KnittedKraken: React.FC = () => {
	const frame = useCurrentFrame();
	// Animated "on twos" like real stop motion.
	const f = frame - (frame % 2);
	const h = Math.floor(frame / 2);
	const ship = shipState(f);
	const unravel = k(f, [SNAP, SNAP + 44], [0, 1]);
	const dawn = k(f, [800, 890], [0, 1]);

	const A = toWorld(f, 80, -200);
	const K = toWorld(f, 0, -268);
	const camT = [0, 140, 200, 320, 360, 500, 540, 650, 700, 760, 800, 850, 900];
	const cx = k(f, camT, [
		880,
		960,
		1080,
		1080,
		A.x,
		A.x,
		960,
		960,
		K.x,
		K.x,
		1080,
		ship.x - 120,
		ship.x - 120,
	]);
	const cy = k(f, camT, [
		560,
		540,
		480,
		480,
		A.y,
		A.y,
		600,
		600,
		K.y,
		K.y,
		470,
		500,
		500,
	]);
	const cs = k(
		f,
		camT,
		[1.08, 1, 0.9, 0.9, 1.4, 1.4, 0.88, 0.88, 1.55, 1.55, 0.78, 0.85, 0.88],
	);
	const crot = k(f, [500, 560, 640, 700], [0, -2.5, -2.5, 0]);
	const jx = (random(`camx${h}`) - 0.5) * 2.4;
	const jy = (random(`camy${h}`) - 0.5) * 2.4;

	const skyTop = interpolateColors(
		f,
		[0, 200, 800, 890],
		['#1b2a4e', '#0b1430', '#0b1430', '#6b8cc7'],
	);
	const skyBottom = interpolateColors(
		f,
		[0, 200, 800, 890],
		['#3b4f7a', '#24345c', '#24345c', '#ffd59a'],
	);
	const cloudColor = interpolateColors(
		f,
		[0, 200, 800, 890],
		['#34416a', '#222c4c', '#222c4c', '#f6e3c8'],
	);

	const tents = tentacles(f);
	const t4cut = tentacles(CUT);
	const cutT = 0.66;
	const cutPoint = bez(t4cut[3].pts, cutT);
	const tipFall = f - CUT;
	const tipPts = new Array(9)
		.fill(0)
		.map((_, i) => bez(t4cut[3].pts, lerp(cutT, 1, i / 8)));
	const tipCenter = tipPts[4];
	const flash = LIGHTNING.reduce(
		(acc, l) => Math.max(acc, k(f, [l, l + 2, l + 8], [0, 1, 0])),
		0,
	);
	const storm = k(f, [160, 200, 780, 830], [0, 1, 1, 0]);
	const lantern = toWorld(f, -370, -120);
	const lanternFlicker = 0.75 + 0.25 * noise2D('lantern', f / 6, 0);
	const sunY = k(f, [810, 900], [700, 360]);

	return (
		<AbsoluteFill style={{backgroundColor: '#050a16', overflow: 'hidden'}}>
			<svg viewBox="0 0 1920 1080" width="100%" height="100%">
				<defs>
					<filter id="felt" x="-5%" y="-5%" width="110%" height="110%">
						<feTurbulence
							type="fractalNoise"
							baseFrequency="0.8"
							numOctaves={2}
							seed={(h % 3) + 1}
							result="noise"
						/>
						<feDisplacementMap
							in="SourceGraphic"
							in2="noise"
							scale={4}
							xChannelSelector="R"
							yChannelSelector="G"
							result="fuzzy"
						/>
						<feColorMatrix
							in="noise"
							type="matrix"
							values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1"
							result="gray"
						/>
						<feComposite in="gray" in2="fuzzy" operator="in" result="grayIn" />
						<feComposite
							in="fuzzy"
							in2="grayIn"
							operator="arithmetic"
							k1={0.6}
							k2={0.62}
							k3={0}
							k4={0}
						/>
					</filter>
					<pattern
						id="knit"
						width={10}
						height={9}
						patternUnits="userSpaceOnUse"
					>
						<path
							d="M 0 0 L 5 7 L 10 0"
							fill="none"
							stroke="rgba(0,0,0,0.22)"
							strokeWidth={1.8}
						/>
					</pattern>
					<linearGradient id="kk-sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor={skyTop} />
						<stop offset="1" stopColor={skyBottom} />
					</linearGradient>
					<radialGradient id="kk-lantern">
						<stop offset="0" stopColor="#ffcf7a" stopOpacity={0.85} />
						<stop offset="0.4" stopColor="#ffb347" stopOpacity={0.35} />
						<stop offset="1" stopColor="#ffb347" stopOpacity={0} />
					</radialGradient>
				</defs>
				<g
					transform={`translate(${960 + jx} ${540 + jy}) rotate(${crot}) scale(${cs}) translate(${-cx} ${-cy})`}
				>
					<rect
						x={-1400}
						y={-1000}
						width={4720}
						height={3400}
						fill="url(#kk-sky)"
					/>
					{dawn > 0 ? (
						<g
							transform={`translate(1650 ${sunY}) rotate(${f * 0.6})`}
							filter="url(#felt)"
						>
							{new Array(12).fill(0).map((_, i) => (
								<line
									key={i}
									x1={0}
									y1={-110}
									x2={0}
									y2={-150}
									transform={`rotate(${i * 30})`}
									stroke="#ffcf5c"
									strokeWidth={14}
									strokeLinecap="round"
								/>
							))}
							<circle r={92} fill="#ffcf5c" stroke="#e8a33a" strokeWidth={6} />
							<circle
								r={78}
								fill="none"
								stroke="#fff3c4"
								strokeWidth={3}
								strokeDasharray="8 6"
							/>
						</g>
					) : null}
					{CLOUDS.map((c, i) => {
						const x = ((c.x - f * c.speed + 1400) % 3600) - 1000;
						return (
							<g key={i} transform={`translate(${x} ${c.y}) scale(${c.s})`}>
								<g filter="url(#felt)">
									{PUFFS.map(([dx, dy, r], j) => (
										<circle key={j} cx={dx} cy={dy} r={r} fill={cloudColor} />
									))}
								</g>
								{PUFFS.map(([dx, dy, r], j) => (
									<circle
										key={j}
										cx={dx}
										cy={dy}
										r={r - 8}
										fill="none"
										stroke="#c9d6f0"
										strokeOpacity={0.25}
										strokeWidth={2}
										strokeDasharray="7 6"
									/>
								))}
							</g>
						);
					})}
					{LIGHTNING.map((l) =>
						f >= l && f < l + 6 ? (
							<path
								key={l}
								d={`M ${300 + random(`lx${l}`) * 1300} -300 l -60 260 l 70 0 l -90 280 l 170 -340 l -80 0 l 60 -200 Z`}
								fill="#ffe066"
								stroke="#c79a1a"
								strokeWidth={4}
								filter="url(#felt)"
							/>
						) : null,
					)}
					<SeaLayer i={0} f={f} foam={false} />
					<SeaLayer i={1} f={f} foam={false} />
					<KrakenHead f={f} h={h} unravel={unravel} />
					<SeaLayer i={2} f={f} foam={false} />
					<Whirlpool f={f} />
					<Ship f={f} h={h} />
					<g filter="url(#felt)" opacity={1 - unravel}>
						{tents.map((t, i) => (
							<TentacleBody
								key={i}
								pts={t.pts}
								from={0}
								to={i === 3 && f >= CUT ? cutT : t.grow}
								w0={t.w0}
								w1={t.w1}
								widthMul={1 - unravel * 0.8}
							/>
						))}
						{f >= CUT && tipFall < 70 ? (
							<g
								transform={`translate(${tipFall * 2} ${0.45 * tipFall * tipFall}) rotate(${tipFall * 4} ${tipCenter.x} ${tipCenter.y})`}
								opacity={k(tipFall, [45, 70], [1, 0])}
							>
								<TentacleBody
									pts={[tipPts[0], tipPts[3], tipPts[5], tipPts[8]]}
									from={0}
									to={1}
									w0={lerp(t4cut[3].w0, t4cut[3].w1, cutT)}
									w1={t4cut[3].w1}
									widthMul={1}
								/>
							</g>
						) : null}
					</g>
					<SeaLayer i={3} f={f} foam />
					<SeaLayer i={4} f={f} foam />
					<SeaLayer i={5} f={f} foam={false} />
					<Swoosh at={cutPoint} f={f} f0={CUT - 4} angle={20} />
					<Bits at={cutPoint} f={f} f0={CUT} seed="cut" count={18} spread={6} />
					<Swoosh at={K} f={f} f0={SNAP - 4} angle={-10} />
					<Bits at={K} f={f} f0={SNAP} seed="snap" count={40} spread={9} />
					<circle
						cx={lantern.x}
						cy={lantern.y}
						r={260 * (0.9 + lanternFlicker * 0.1)}
						fill="url(#kk-lantern)"
						style={{mixBlendMode: 'screen'}}
						opacity={0.55 + lanternFlicker * 0.3}
					/>
				</g>
				<g opacity={storm * 0.55}>
					{new Array(90).fill(0).map((_, i) => {
						const x = ((random(`rx${i}`) * 2200 + f * 9) % 2200) - 140;
						const y = ((random(`ry${i}`) * 1240 + f * 34) % 1240) - 80;
						return (
							<line
								key={i}
								x1={x}
								y1={y}
								x2={x - 9}
								y2={y + 30}
								stroke="#cfe0ff"
								strokeWidth={2.5}
								strokeLinecap="round"
								strokeDasharray="5 3"
							/>
						);
					})}
				</g>
			</svg>
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse at 50% 45%, rgba(255,190,110,${0.06 + dawn * 0.12}) 0%, rgba(0,0,0,0) 55%, rgba(4,10,28,${0.6 - dawn * 0.25}) 100%)`,
				}}
			/>
			<AbsoluteFill
				style={{backgroundColor: '#fffbe8', opacity: flash * 0.55}}
			/>
			<AbsoluteFill style={{mixBlendMode: 'overlay', opacity: 0.22}}>
				<svg width="100%" height="100%">
					<filter id="kk-grain">
						<feTurbulence
							type="fractalNoise"
							baseFrequency="0.85"
							numOctaves={2}
							seed={h % 7}
						/>
						<feColorMatrix type="saturate" values="0" />
					</filter>
					<rect width="100%" height="100%" filter="url(#kk-grain)" />
				</svg>
			</AbsoluteFill>
			<Title
				f={f}
				h={h}
				inAt={10}
				outAt={132}
				text="The Knitted Kraken"
				sub="a stop-motion sea yarn"
				top={false}
			/>
			<Title
				f={f}
				h={h}
				inAt={852}
				outAt={960}
				text="The End"
				sub="stitched by hand, one frame at a time"
				top
			/>
		</AbsoluteFill>
	);
};

const Title: React.FC<{
	f: number;
	h: number;
	inAt: number;
	outAt: number;
	text: string;
	sub: string;
	top: boolean;
}> = ({f, h, inAt, outAt, text, sub, top}) => {
	if (f < inAt || f > outAt) {
		return null;
	}
	const o = k(f, [inAt, inAt + 12, outAt - 14, outAt], [0, 1, 1, 0]);
	const shown = Math.floor((f - inAt) / 2);
	return (
		<AbsoluteFill
			style={{
				justifyContent: top ? 'flex-start' : 'center',
				paddingTop: top ? 70 : 0,
				alignItems: top ? 'flex-start' : 'center',
				paddingLeft: top ? 90 : 0,
				flexDirection: 'column',
				opacity: o,
			}}
		>
			<div
				style={{
					padding: '26px 70px 30px',
					border: '4px dashed rgba(244,230,200,0.7)',
					borderRadius: 28,
					background: 'rgba(12,22,48,0.55)',
					textAlign: 'center',
				}}
			>
				<div
					style={{
						fontFamily: pirata,
						fontSize: 150,
						lineHeight: 1,
						color: '#f4e6c8',
					}}
				>
					{text.split('').map((ch, i) => (
						<span
							key={i}
							style={{
								display: 'inline-block',
								whiteSpace: 'pre',
								opacity: i <= shown ? 1 : 0,
								transform: `translate(0px, ${(random(`ty${i}-${h}`) - 0.5) * 4}px) rotate(${(random(`tr${i}-${h}`) - 0.5) * 5}deg)`,
								textShadow: '0 5px 0 #7a2d1a, 0 10px 24px rgba(0,0,0,0.55)',
							}}
						>
							{ch}
						</span>
					))}
				</div>
				<div
					style={{
						fontFamily: fredoka,
						fontWeight: 500,
						fontSize: 38,
						color: '#ffcf7a',
						marginTop: 10,
						letterSpacing: 2,
						opacity: k(f, [inAt + 24, inAt + 36], [0, 1]),
					}}
				>
					{sub}
				</div>
			</div>
		</AbsoluteFill>
	);
};
