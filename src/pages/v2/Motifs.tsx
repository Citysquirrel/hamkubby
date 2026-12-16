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
					<path
						key={y}
						transform={`translate(0 ${y})`}
						d="M0 32.7C40 35.5 78 37 116 37C230 37 315 23 429 23C454 23 478 23.6 500 24.7"
					/>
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

export function BackgroundEffects({ portrait }: { portrait: string }) {
	return (
		<div className="kub-background-effects" aria-hidden="true">
			<img className="kub-portrait-echo" src={portrait} alt="" decoding="async" />
			<div className="kub-frost-mist" />
		</div>
	);
}

