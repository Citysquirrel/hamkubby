import { useState } from "react";

export function Horn({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
	return (
		<span className={`kub-horn ${className}`} data-tone={tone} aria-hidden="true">
			<img src="/images/v2/horn_light.svg" data-tone="light" alt="" decoding="sync" loading="eager" />
			<img src="/images/v2/horn_dark.svg" data-tone="dark" alt="" decoding="sync" loading="eager" />
		</span>
	);
}

const riceCakeColors = {
	pink: { fill: "#E6A8B8", shade: "#CB839D" },
	white: { fill: "#FFF5E9", shade: "#DFCCC2" },
	green: { fill: "#A9C5B4", shade: "#7EAA96" },
};

export function RiceCake({ color, className = "" }: { color: keyof typeof riceCakeColors; className?: string }) {
	const { fill, shade } = riceCakeColors[color];
	return (
		<svg className={`kub-rice-cake ${className}`} viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
			<path d="M4 21C4 11 10 5 20 5s16 6 16 16c0 9-6 14-16 14S4 30 4 21Z" fill={fill} />
			<path d="M7 25c6 6 19 7 26-1-1 7-6 11-13 11S9 32 7 25Z" fill={shade} />
			<path
				d="M4 21C4 11 10 5 20 5s16 6 16 16c0 9-6 14-16 14S4 30 4 21Z"
				stroke="#493B3D"
				strokeWidth="2.4"
				strokeLinejoin="round"
			/>
			<path d="M12 14q3-3 7-3" stroke="#FFFDF8" strokeWidth="2.8" strokeLinecap="round" />
		</svg>
	);
}

function GoblinFlame({ className = "" }: { className?: string }) {
	return (
		<svg
			className={`kub-goblin-flame ${className}`}
			viewBox="0 0 80 108"
			fill="none"
			aria-hidden="true"
			focusable="false"
		>
			<path
				d="M43 8c5 21-16 25-9 43 3-9 11-12 14-21 0 16 19 23 18 42-1 17-12 28-27 28S13 88 14 73c1-13 12-19 9-33 9 4 10 10 9 15C24 34 44 29 43 8Z"
				fill="currentColor"
			/>
			<path
				d="M41 55c-2 14 12 19 10 30-1 8-7 12-13 10-11-3-13-15-7-24-1 10 5 12 6 8-2-9 4-14 4-24Z"
				fill="var(--kub-bg)"
				opacity=".7"
			/>
		</svg>
	);
}

const petalPath = "M72 74C58 62 47 43 52 28c3-11 14-12 20-4 7-9 18-6 21 5 5 16-9 35-21 45Z";
const petalAngles = [0, 72, 144, 216, 288];

function FrostFlower({ variant, offset }: { variant: "folded" | "rounded"; offset: { x: number; y: number } }) {
	return (
		<svg
			viewBox="0 0 144 144"
			fill="none"
			style={{ translate: `${offset.x}px ${offset.y}px` }}
			aria-hidden="true"
			focusable="false"
		>
			{variant === "rounded" ? (
				petalAngles.map((angle) => (
					<g key={angle} transform={`rotate(${angle} 72 74)`}>
						<path d={petalPath} fill="currentColor" />
						<path
							d="M72 62c-4-13-4-24 0-31"
							stroke="var(--kub-bg)"
							strokeWidth="3"
							strokeLinecap="round"
							opacity=".55"
						/>
					</g>
				))
			) : (
				<>
					<path
						d="M69 72C48 75 20 78 18 59c-2-15 8-32 19-29 16 3 26 22 32 42ZM69 72C56 52 48 30 61 18 72 7 86 8 94 18c14 18-5 37-25 54ZM71 73c10-20 26-47 39-38 11 8 18 28 12 39-7 12-32 8-51-1ZM71 75c22 4 47 12 40 29-5 14-20 22-32 15-12-8-11-28-8-44ZM68 75c0 23-3 43-17 44-15 2-28-9-28-22 1-14 26-19 45-22Z"
						fill="currentColor"
					/>
					<path
						d="M58 61C46 44 35 41 30 57m39-4c-4-16 2-27 10-28M86 67c10-3 18-9 20-16M82 89c10 12 10 18 4 20M55 89c-8 5-15 9-16 15"
						stroke="var(--kub-bg)"
						strokeWidth="3"
						strokeLinecap="round"
						opacity=".55"
					/>
				</>
			)}
			<circle cx={variant === "rounded" ? 72 : 69} cy="74" r="6" fill="var(--kub-bg)" opacity=".7" />
		</svg>
	);
}

const staffLines = [-14, -7, 0, 7, 14];
const staffNotes = [
	{ x: 60, y: 43, scale: 0.12, rotate: 8 },
	{ x: 150, y: 29.5, scale: 0.14, rotate: -14 },
	{ x: 230, y: 36, scale: 0.11, rotate: 20 },
	{ x: 310, y: 17, scale: 0.13, rotate: 0 },
];

/** 히어로 배너에 흐르는 오선. 배경 꽃과 같은 꽃잎을 음표로 얹는다. */
export function MusicStaff() {
	return (
		<svg
			className="kub-staff"
			viewBox="0 0 500 60"
			preserveAspectRatio="xMinYMid slice"
			fill="none"
			aria-hidden="true"
			focusable="false"
		>
			<g stroke="currentColor" opacity=".26">
				{staffLines.map((y) => (
					<path key={y} transform={`translate(0 ${y})`} d="M0 32.7C40 35.5 78 37 116 37C230 37 315 23 429 23C454 23 478 23.6 500 24.7" />
				))}
			</g>
			<g fill="currentColor" opacity=".5">
				{staffNotes.map(({ x, y, scale, rotate }) => (
					<g key={x} transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale}) translate(-72 -74)`}>
						{petalAngles.map((angle) => (
							<path key={angle} transform={`rotate(${angle} 72 74)`} d={petalPath} />
						))}
					</g>
				))}
			</g>
		</svg>
	);
}

export function BackgroundEffects() {
	const [flowerOffsets] = useState(() =>
		Array.from({ length: 5 }, () => ({
			x: Math.round((Math.random() - 0.5) * 24),
			y: Math.round((Math.random() - 0.5) * 40),
		})),
	);

	return (
		<div className="kub-background-effects" aria-hidden="true">
			<div className="kub-frost-mist" />
			<div className="kub-frost-flowers">
				{flowerOffsets.map((offset, index) => (
					<FrostFlower key={index} variant="rounded" offset={offset} />
				))}
			</div>
		</div>
	);
}
