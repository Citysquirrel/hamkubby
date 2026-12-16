import { useEffect, useRef } from "react";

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

// 상하좌우 이웃과의 차이를 키우는 3×3 샤프닝으로 윤곽을 또렷하게 한다(흐림 없이 콘서트 영상처럼 쨍하게).
function sharpen(context: CanvasRenderingContext2D, amount: number) {
	const { width, height } = context.canvas;
	const pixels = context.getImageData(0, 0, width, height);
	const source = pixels.data.slice();
	const row = width * 4;
	for (let y = 1; y < height - 1; y++) {
		for (let x = 1; x < width - 1; x++) {
			for (let channel = 0; channel < 3; channel++) {
				const index = y * row + x * 4 + channel;
				const center = source[index];
				pixels.data[index] =
					center +
					amount *
						(4 * center - source[index - 4] - source[index + 4] - source[index - row] - source[index + row]);
			}
		}
	}
	context.putImageData(pixels, 0, 0);
}

// 배경 그림을 LED 한 칸마다 한 가지 색으로 줄여 그리고, 칸 경계를 화면 기준 점 격자에 맞춘다.
// 격자 켜기·칸 크기·최대 폭·세로 위치는 tokens.css의 --kub-led-grid, --kub-led-pitch, --kub-led-max-width, --kub-led-y를 읽는다.
function LedPortrait({ src }: { src: string }) {
	const ledRef = useRef<HTMLDivElement>(null);
	const frameRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const image = new Image();
		let pending = 0;
		let drawn = "";
		const draw = () => {
			const led = ledRef.current;
			const frame = frameRef.current;
			const canvas = canvasRef.current;
			const context = canvas?.getContext("2d");
			if (!led || !frame || !canvas || !context || !image.naturalWidth) return;
			const style = getComputedStyle(canvas);
			const grid = style.getPropertyValue("--kub-led-grid").trim() !== "off";
			const ledPitch = grid ? parseFloat(style.getPropertyValue("--kub-led-pitch")) || 8 : 1;
			const maxWidth = parseFloat(style.getPropertyValue("--kub-led-max-width")) || 1900;
			const width = Math.min(window.innerWidth, maxWidth);
			const columns = Math.ceil(width / ledPitch);
			// 휴대폰 주소창처럼 높이만 바뀌면 다시 그리지 않고 위치만 옮긴다.
			const sharpness = parseFloat(style.getPropertyValue("--kub-led-sharpen")) || 0;
			const key = `${grid} ${ledPitch} ${columns} ${sharpness}`;
			if (key !== drawn) {
				drawn = key;
				// 격자를 끄면 칸으로 줄이지 않고 화면 해상도까지 그려 매끈하게 보인다.
				canvas.width = grid ? columns : Math.min(image.naturalWidth, Math.ceil(width * window.devicePixelRatio));
				canvas.height = Math.ceil((canvas.width * image.naturalHeight) / image.naturalWidth);
				context.imageSmoothingQuality = "high";
				context.drawImage(image, 0, 0, canvas.width, canvas.height);
				if (sharpness > 0) sharpen(context, sharpness);
				frame.style.width = `${columns * ledPitch}px`;
				led.dataset.grid = grid ? "on" : "off";
			}
			const height = grid ? canvas.height * ledPitch : (columns * image.naturalHeight) / image.naturalWidth;
			const centerY = (parseFloat(style.getPropertyValue("--kub-led-y")) || 45) / 100;
			frame.style.left = `${Math.round((window.innerWidth - columns * ledPitch) / 2 / ledPitch) * ledPitch}px`;
			frame.style.top = `${Math.round((window.innerHeight * centerY - height / 2) / ledPitch) * ledPitch}px`;
		};
		const redraw = () => {
			cancelAnimationFrame(pending);
			pending = requestAnimationFrame(draw);
		};
		image.addEventListener("load", draw);
		image.src = src;
		window.addEventListener("resize", redraw);
		return () => {
			cancelAnimationFrame(pending);
			image.removeEventListener("load", draw);
			window.removeEventListener("resize", redraw);
		};
	}, [src]);
	return (
		<div ref={ledRef} className="kub-portrait-led">
			<div ref={frameRef} className="kub-portrait-echo">
				<canvas ref={canvasRef} />
			</div>
		</div>
	);
}

export function BackgroundEffects({ portrait }: { portrait: string }) {
	return (
		<div className="kub-background-effects" aria-hidden="true">
			<LedPortrait src={portrait} />
			<div className="kub-frost-mist" />
		</div>
	);
}

