import { useState, type CSSProperties } from "react";
import { formatPlaybackTime, playbackRange, type QueueTrack } from "../lib/player";

export function PlayerTimeline({
	track,
	duration,
	position,
	ready,
	onSeek,
}: {
	track?: QueueTrack;
	duration: number;
	position: number;
	ready: boolean;
	onSeek: (time: number) => void;
}) {
	const [preview, setPreview] = useState<number | null>(null);
	const [anchor, setAnchor] = useState(50);
	const [dismissed, setDismissed] = useState(false);
	const { start, end, span, elapsed, total } = playbackRange(track, position, duration);
	const disabled = !track || !ready || span <= 0;
	const percent = (time: number) => (span ? Math.max(0, Math.min(100, ((time - start) / span) * 100)) : 0);
	const style = {
		"--kub-range-fill": `${percent(position)}%`,
		"--kub-preview-anchor": `${anchor}%`,
	} as CSSProperties;

	return (
		<div
			className="kub-player-progress"
			data-player-no-drag
			style={style}
			data-dismissed={dismissed}
			onPointerEnter={() => setDismissed(false)}
			onPointerLeave={() => setPreview(null)}
			onFocusCapture={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) setDismissed(false);
			}}
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					setDismissed(true);
				}
			}}
		>
			<div className="kub-timeline-rail">
				<input
					name="kub-player-seek"
					aria-label="노래 재생 위치"
					aria-valuetext={`${formatPlaybackTime(elapsed)} / ${total}`}
					type="range"
					min={start}
					max={Math.max(start + 0.1, end)}
					step={0.1}
					value={Math.max(start, Math.min(position, end))}
					disabled={disabled}
					onFocus={() => {
						setPreview(null);
						setAnchor(percent(position));
					}}
					onPointerMove={(event) => {
						const rect = event.currentTarget.getBoundingClientRect();
						const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
						setAnchor(ratio * 100);
						setPreview(start + ratio * span);
					}}
					onChange={(event) => {
						const time = Number(event.target.value);
						setPreview(time);
						setAnchor(percent(time));
						onSeek(Math.max(start, Math.min(time, end - 0.1)));
					}}
				/>
			</div>
			<div className="kub-timeline-times">
				<output>{formatPlaybackTime(elapsed)}</output>
				<span>{total}</span>
			</div>
			{!disabled && (
				<output className="kub-timeline-preview" aria-hidden="true">
					{formatPlaybackTime((preview ?? position) - start)}
				</output>
			)}
		</div>
	);
}
