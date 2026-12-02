import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadShippori} from '@remotion/google-fonts/ShipporiMincho';
import {noise2D} from '@remotion/noise';
import React from 'react';
import {
	AbsoluteFill,
	Audio,
	Easing,
	Img,
	Sequence,
	interpolate,
	random,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

const {fontFamily: serif} = loadCormorant('normal', {
	weights: ['400', '500'],
	subsets: ['latin'],
});
const {fontFamily: mincho} = loadShippori('normal', {weights: ['500']});

export const SUMMER_FPS = 24;
export const SUMMER_SCENE = 12 * SUMMER_FPS;
export const SUMMER_DURATION = 5 * SUMMER_SCENE;
const CROSSFADE = 20;

// Every AI still is 1376x768 with a thin black band along the top edge.
const IMG_W = 1376;
const IMG_H = 768;
const IMG_TOP_CROP = 16;

const img = {
	kitchen: staticFile('summer-memories/a-kitchen.png'),
	hands: staticFile('summer-memories/d-hands.png'),
	pot: staticFile('summer-memories/e-pot.png'),
};

const ease = Easing.bezier(0.45, 0, 0.25, 1);

type Framing = {
	// Point of the image (0-1) that sits at the centre of the frame.
	x: number;
	y: number;
	// 1 = the whole image just covers the frame.
	zoom: number;
};

const Shot: React.FC<{
	src: string;
	from: Framing;
	to: Framing;
	durationInFrames: number;
	blurFrom: number | null;
}> = ({src, from, to, durationInFrames, blurFrom}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const t = interpolate(frame, [0, durationInFrames], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: ease,
	});
	const usableH = IMG_H - IMG_TOP_CROP;
	const zoom = interpolate(t, [0, 1], [from.zoom, to.zoom]);
	const scale = Math.max(width / IMG_W, height / usableH) * zoom;
	const drawnW = IMG_W * scale;
	const drawnUsableH = usableH * scale;
	const fx = interpolate(t, [0, 1], [from.x, to.x]) * drawnW;
	const fy = interpolate(t, [0, 1], [from.y, to.y]) * drawnUsableH;
	const left = Math.min(0, Math.max(width - drawnW, width / 2 - fx));
	const top = Math.min(0, Math.max(height - drawnUsableH, height / 2 - fy));
	const blur =
		blurFrom === null
			? 0
			: interpolate(frame, [0, 40], [blurFrom, 0], {
					extrapolateRight: 'clamp',
					easing: Easing.out(Easing.quad),
				});

	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			<Img
				src={src}
				style={{
					position: 'absolute',
					width: drawnW,
					height: IMG_H * scale,
					maxWidth: 'none',
					maxHeight: 'none',
					left,
					top: top - IMG_TOP_CROP * scale,
					filter: blur > 0 ? `blur(${blur}px)` : undefined,
				}}
			/>
		</AbsoluteFill>
	);
};

const LightRays: React.FC<{
	originX: number;
	angle: number;
	intensity: number;
}> = ({originX, angle, intensity}) => {
	const frame = useCurrentFrame();
	const breathe = 0.75 + 0.25 * Math.sin(frame / 38);
	const drift = Math.sin(frame / 90) * 1.5;
	return (
		<AbsoluteFill
			style={{
				mixBlendMode: 'screen',
				opacity: intensity * breathe,
				pointerEvents: 'none',
			}}
		>
			<div
				style={{
					position: 'absolute',
					left: `${originX * 100}%`,
					top: '-30%',
					width: '90%',
					height: '170%',
					transformOrigin: '0% 0%',
					transform: `rotate(${angle + drift}deg)`,
					background:
						'repeating-linear-gradient(90deg, rgba(255,225,166,0) 0px, rgba(255,225,166,0.55) 60px, rgba(255,225,166,0) 150px, rgba(255,225,166,0) 210px, rgba(255,236,196,0.35) 250px, rgba(255,225,166,0) 330px)',
					maskImage:
						'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 85%)',
					WebkitMaskImage:
						'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 85%)',
					filter: 'blur(18px)',
				}}
			/>
		</AbsoluteFill>
	);
};

const Dust: React.FC<{
	count: number;
	seed: string;
	region: {x: number; y: number; w: number; h: number};
}> = ({count, seed, region}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	return (
		<AbsoluteFill style={{mixBlendMode: 'screen', pointerEvents: 'none'}}>
			{new Array(count).fill(true).map((_, i) => {
				const baseX = random(`${seed}-x-${i}`);
				const baseY = random(`${seed}-y-${i}`);
				const size = 2 + random(`${seed}-s-${i}`) * 5;
				const speed = 0.3 + random(`${seed}-v-${i}`) * 0.7;
				const x =
					(region.x + baseX * region.w) * width +
					noise2D(`${seed}-nx`, i, frame / 160) * 60;
				const yRaw =
					(baseY * region.h * height - frame * speed) % (region.h * height);
				const y =
					region.y * height +
					(yRaw < 0 ? yRaw + region.h * height : yRaw) +
					noise2D(`${seed}-ny`, i, frame / 140) * 30;
				const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame / 20 + i * 1.7));
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x,
							top: y,
							width: size,
							height: size,
							borderRadius: '50%',
							background:
								'radial-gradient(circle, rgba(255,240,205,1) 0%, rgba(255,225,166,0) 70%)',
							opacity: twinkle,
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};

const Steam: React.FC<{x: number; y: number; spread: number}> = ({
	x,
	y,
	spread,
}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const puffs = 14;
	const life = 110;
	return (
		<AbsoluteFill style={{mixBlendMode: 'screen', pointerEvents: 'none'}}>
			{new Array(puffs).fill(true).map((_, i) => {
				const offset = (i / puffs) * life;
				const age = ((frame + offset) % life) / life;
				const sway = noise2D('steam', i, (frame + offset) / 70) * spread;
				const size = interpolate(age, [0, 1], [90, 320]);
				const opacity = interpolate(age, [0, 0.2, 1], [0, 0.32, 0]);
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x * width + sway - size / 2,
							top: y * height - age * 520 - size / 2,
							width: size,
							height: size * 1.3,
							borderRadius: '50%',
							background:
								'radial-gradient(ellipse, rgba(255,250,240,0.9) 0%, rgba(255,245,230,0) 65%)',
							filter: 'blur(14px)',
							opacity,
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};

const Butterfly: React.FC<{
	seed: string;
	color: string;
	start: {x: number; y: number};
	size: number;
}> = ({seed, color, start, size}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const x = start.x * width + frame * 1.6 + noise2D(seed, 0, frame / 60) * 160;
	const y =
		start.y * height +
		noise2D(seed, 1, frame / 50) * 110 +
		Math.sin(frame / 6) * 6;
	const flap = 0.25 + 0.75 * Math.abs(Math.sin(frame / 2.2));
	const tilt = noise2D(seed, 2, frame / 40) * 25;
	return (
		<svg
			width={size}
			height={size}
			viewBox="-50 -50 100 100"
			style={{
				position: 'absolute',
				left: x - size / 2,
				top: y - size / 2,
				transform: `rotate(${tilt}deg)`,
				filter: 'drop-shadow(0 2px 2px rgba(40,50,20,0.35))',
				overflow: 'visible',
			}}
		>
			<g transform={`scale(${flap} 1)`}>
				<path
					d="M0 -4 C -18 -42, -48 -30, -40 -6 C -36 6, -16 6, 0 2 Z"
					fill={color}
					stroke="#3a2a1a"
					strokeWidth={2}
				/>
				<path
					d="M0 -4 C 18 -42, 48 -30, 40 -6 C 36 6, 16 6, 0 2 Z"
					fill={color}
					stroke="#3a2a1a"
					strokeWidth={2}
				/>
				<path
					d="M0 2 C -14 6, -30 26, -16 32 C -6 34, -2 18, 0 8 Z"
					fill={color}
					opacity={0.85}
					stroke="#3a2a1a"
					strokeWidth={2}
				/>
				<path
					d="M0 2 C 14 6, 30 26, 16 32 C 6 34, 2 18, 0 8 Z"
					fill={color}
					opacity={0.85}
					stroke="#3a2a1a"
					strokeWidth={2}
				/>
			</g>
			<ellipse cx={0} cy={4} rx={3} ry={14} fill="#3a2a1a" />
		</svg>
	);
};

const LeafDapple: React.FC<{intensity: number}> = ({intensity}) => {
	const frame = useCurrentFrame();
	const spots = 18;
	return (
		<AbsoluteFill
			style={{
				mixBlendMode: 'soft-light',
				opacity: intensity,
				pointerEvents: 'none',
			}}
		>
			{new Array(spots).fill(true).map((_, i) => {
				const x =
					random(`dapple-x-${i}`) * 100 + noise2D('dx', i, frame / 90) * 4;
				const y =
					random(`dapple-y-${i}`) * 100 + noise2D('dy', i, frame / 90) * 4;
				const r = 6 + random(`dapple-r-${i}`) * 12;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: `${x}%`,
							top: `${y}%`,
							width: `${r}%`,
							height: `${r * 1.4}%`,
							borderRadius: '50%',
							background:
								'radial-gradient(ellipse, rgba(255,240,190,0.9) 0%, rgba(255,240,190,0) 70%)',
							filter: 'blur(20px)',
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};

const Grade: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			<AbsoluteFill
				style={{
					background:
						'linear-gradient(160deg, rgba(255,225,166,0.16) 0%, rgba(255,225,166,0) 45%, rgba(7,139,208,0.06) 100%)',
					mixBlendMode: 'soft-light',
					pointerEvents: 'none',
				}}
			/>
			<AbsoluteFill
				style={{
					background:
						'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(30,18,8,0.42) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<AbsoluteFill
				style={{opacity: 0.07, mixBlendMode: 'overlay', pointerEvents: 'none'}}
			>
				<svg width="100%" height="100%">
					<filter id="summer-grain">
						<feTurbulence
							type="fractalNoise"
							baseFrequency={0.9}
							numOctaves={2}
							seed={Math.floor(frame / 2) % 30}
						/>
					</filter>
					<rect width="100%" height="100%" filter="url(#summer-grain)" />
				</svg>
			</AbsoluteFill>
		</>
	);
};

const SceneFade: React.FC<{
	children: React.ReactNode;
	fadeIn: boolean;
}> = ({children, fadeIn}) => {
	const frame = useCurrentFrame();
	const opacity = fadeIn
		? interpolate(frame, [0, CROSSFADE], [0, 1], {
				extrapolateRight: 'clamp',
				easing: Easing.inOut(Easing.quad),
			})
		: 1;
	return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

const Title: React.FC<{
	inAt: number;
	outAt: number;
	size: number;
	subtitle: string;
	lower: boolean;
}> = ({inAt, outAt, size, subtitle, lower}) => {
	const frame = useCurrentFrame();
	const opacity = interpolate(
		frame,
		[inAt, inAt + 30, outAt - 30, outAt],
		[0, 1, 1, 0],
		{extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
	);
	const rise = interpolate(frame, [inAt, outAt], [12, -6], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return (
		<AbsoluteFill
			style={{
				justifyContent: lower ? 'flex-end' : 'center',
				alignItems: 'center',
				paddingBottom: lower ? 110 : 0,
				opacity,
				transform: `translateY(${rise}px)`,
				color: '#FFF8EA',
				textShadow: '0 0 2px rgba(50,28,8,0.6), 0 2px 22px rgba(50,28,8,0.75)',
				background: lower
					? 'linear-gradient(180deg, rgba(30,18,6,0) 55%, rgba(30,18,6,0.5) 100%)'
					: 'radial-gradient(ellipse 45% 22% at center, rgba(30,18,6,0.42) 0%, rgba(30,18,6,0) 100%)',
			}}
		>
			<div
				style={{
					fontFamily: serif,
					fontWeight: 500,
					fontSize: size,
					letterSpacing: size * 0.22,
					marginRight: -size * 0.22,
				}}
			>
				SUMMER MEMORIES
			</div>
			<div
				style={{
					fontFamily: mincho,
					fontSize: size * 0.32,
					letterSpacing: size * 0.12,
					marginTop: size * 0.25,
					opacity: 0.9,
				}}
			>
				{subtitle}
			</div>
		</AbsoluteFill>
	);
};

// Scene 01: through the window into the kitchen, then drift toward grandma.
const SceneKitchen: React.FC = () => {
	return (
		<AbsoluteFill>
			<Shot
				src={img.kitchen}
				durationInFrames={SUMMER_SCENE}
				from={{x: 0.31, y: 0.4, zoom: 2.3}}
				to={{x: 0.55, y: 0.48, zoom: 1.12}}
				blurFrom={null}
			/>
			<LightRays originX={0.22} angle={-28} intensity={0.55} />
			<Dust
				count={40}
				seed="kitchen"
				region={{x: 0.3, y: 0.1, w: 0.4, h: 0.7}}
			/>
			<Title
				inAt={14}
				outAt={150}
				size={92}
				subtitle="夏の思い出 · a little summer story"
				lower={false}
			/>
		</AbsoluteFill>
	);
};

// Scene 02: hands slicing, then the simmering pot.
const SceneCooking: React.FC = () => {
	const half = SUMMER_SCENE / 2;
	return (
		<AbsoluteFill>
			<Sequence durationInFrames={half + CROSSFADE}>
				<Shot
					src={img.hands}
					durationInFrames={half + CROSSFADE}
					from={{x: 0.45, y: 0.6, zoom: 1.08}}
					to={{x: 0.55, y: 0.66, zoom: 1.32}}
					blurFrom={10}
				/>
				<LightRays originX={0.05} angle={-24} intensity={0.4} />
				<Dust
					count={26}
					seed="hands"
					region={{x: 0.05, y: 0.1, w: 0.4, h: 0.6}}
				/>
			</Sequence>
			<Sequence from={half}>
				<SceneFade fadeIn>
					<Shot
						src={img.pot}
						durationInFrames={half}
						from={{x: 0.6, y: 0.5, zoom: 1.3}}
						to={{x: 0.52, y: 0.45, zoom: 1.1}}
						blurFrom={8}
					/>
					<Steam x={0.56} y={0.47} spread={60} />
					<LightRays originX={0.38} angle={-22} intensity={0.45} />
				</SceneFade>
			</Sequence>
		</AbsoluteFill>
	);
};

// Scene 03 (draft): the backyard seen through the kitchen window.
// Replace with the dedicated backyard + granddaughter still once generated.
const SceneBackyard: React.FC = () => {
	return (
		<AbsoluteFill>
			<Shot
				src={img.pot}
				durationInFrames={SUMMER_SCENE}
				from={{x: 0.22, y: 0.42, zoom: 2.9}}
				to={{x: 0.25, y: 0.3, zoom: 3.3}}
				blurFrom={null}
			/>
			<LeafDapple intensity={0.8} />
			<Butterfly
				seed="b1"
				color="#F6C85F"
				start={{x: 0.2, y: 0.55}}
				size={70}
			/>
			<Butterfly
				seed="b2"
				color="#FFFFFF"
				start={{x: 0.05, y: 0.35}}
				size={52}
			/>
			<Dust count={30} seed="yard" region={{x: 0, y: 0, w: 1, h: 0.8}} />
		</AbsoluteFill>
	);
};

// Scene 04 (draft): grandma pauses and smiles.
// Replace with the dedicated smiling close-up once generated.
const SceneSmile: React.FC = () => {
	return (
		<AbsoluteFill>
			<Shot
				src={img.kitchen}
				durationInFrames={SUMMER_SCENE}
				from={{x: 0.48, y: 0.42, zoom: 1.5}}
				to={{x: 0.6, y: 0.36, zoom: 2.6}}
				blurFrom={null}
			/>
			<LightRays originX={0.3} angle={-30} intensity={0.6} />
			<Dust
				count={34}
				seed="smile"
				region={{x: 0.35, y: 0.05, w: 0.4, h: 0.7}}
			/>
		</AbsoluteFill>
	);
};

// Scene 05 (draft): the meal, then a slow pull back to the whole kitchen.
const SceneMeal: React.FC = () => {
	const half = SUMMER_SCENE / 2;
	const frame = useCurrentFrame();
	const fadeOut = interpolate(
		frame,
		[SUMMER_SCENE - 36, SUMMER_SCENE],
		[1, 0],
		{
			extrapolateLeft: 'clamp',
			extrapolateRight: 'clamp',
		},
	);
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<AbsoluteFill style={{opacity: fadeOut}}>
				<Sequence durationInFrames={half + CROSSFADE}>
					<Shot
						src={img.pot}
						durationInFrames={half + CROSSFADE}
						from={{x: 0.3, y: 0.8, zoom: 1.9}}
						to={{x: 0.45, y: 0.72, zoom: 1.45}}
						blurFrom={null}
					/>
					<Steam x={0.5} y={0.45} spread={50} />
				</Sequence>
				<Sequence from={half}>
					<SceneFade fadeIn>
						<Shot
							src={img.kitchen}
							durationInFrames={half}
							from={{x: 0.5, y: 0.5, zoom: 1.35}}
							to={{x: 0.5, y: 0.5, zoom: 1}}
							blurFrom={null}
						/>
						<LightRays originX={0.2} angle={-28} intensity={0.5} />
						<Dust
							count={30}
							seed="end"
							region={{x: 0.2, y: 0.1, w: 0.6, h: 0.7}}
						/>
						<Title
							inAt={40}
							outAt={half + 10}
							size={72}
							subtitle="夏の思い出"
							lower
						/>
					</SceneFade>
				</Sequence>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const scenes: React.FC[] = [
	SceneKitchen,
	SceneCooking,
	SceneBackyard,
	SceneSmile,
	SceneMeal,
];

export const SummerMemories: React.FC = () => {
	const {durationInFrames} = useVideoConfig();
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			{scenes.map((Scene, i) => {
				const isLast = i === scenes.length - 1;
				return (
					<Sequence
						key={i}
						from={i * SUMMER_SCENE}
						durationInFrames={SUMMER_SCENE + (isLast ? 0 : CROSSFADE)}
						name={`Scene 0${i + 1}`}
					>
						<SceneFade fadeIn={i > 0}>
							<Scene />
						</SceneFade>
					</Sequence>
				);
			})}
			<Grade />
			<Audio
				src={staticFile('summer-memories/music-piano.mp3')}
				volume={(f) =>
					interpolate(
						f,
						[0, 24, durationInFrames - 48, durationInFrames],
						[0, 0.9, 0.9, 0],
						{extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
					)
				}
			/>
		</AbsoluteFill>
	);
};
