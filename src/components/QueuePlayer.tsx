import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import YouTube from "react-youtube";
import {
	ChevronDown,
	ChevronUp,
	ExternalLink,
	GripHorizontal,
	ListMusic,
	LoaderCircle,
	Maximize2,
	Minimize2,
	MoreHorizontal,
	Pause,
	Play,
	Repeat,
	Repeat1,
	RotateCcw,
	Shuffle,
	SkipBack,
	SkipForward,
	Volume2,
	VolumeX,
	X,
} from "lucide-react";
import { formatPlaybackTime, playbackRange } from "../lib/player";
import { formatDateToYYYYMMDD } from "../lib/date";
import { useQueuePlayback } from "../hooks/useQueuePlayback";
import type { ResizeEdge, usePlayerLayout } from "../hooks/usePlayerLayout";
import { usePlayerStore } from "../store/usePlayerStore";
import { PlayerLibrary } from "./PlayerLibrary";
import { PlayerTimeline } from "./PlayerTimeline";
import { VideoImage } from "../pages/v2/VideoImage";
import "./queue-player.css";

const resizeLabels: Record<ResizeEdge, string> = {
	left: "왼쪽 너비 조절",
	right: "오른쪽 너비 조절",
	top: "위쪽 높이 조절",
	bottom: "아래쪽 높이 조절",
	"bottom-left": "왼쪽 아래 크기 조절",
	"bottom-right": "오른쪽 아래 크기 조절",
};
// 방향키로 조절할 때 손잡이를 바깥으로 미는 키
const resizeGrowKey: Record<"left" | "right" | "top" | "bottom", string> = {
	left: "ArrowLeft",
	right: "ArrowRight",
	top: "ArrowUp",
	bottom: "ArrowDown",
};

const options = {
	width: "100%",
	height: "100%",
	playerVars: { playsinline: 1, controls: 1, rel: 0, origin: window.location.origin },
};

function VolumeControl({
	value,
	muted,
	onMute,
	onChange,
}: {
	value: number;
	muted: boolean;
	onMute: () => void;
	onChange: (value: number) => void;
}) {
	const [dismissed, setDismissed] = useState(false);
	const [dragging, setDragging] = useState(false);
	const dragPointer = useRef<number | null>(null);
	const volumeRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const dismiss = () => {
			dragPointer.current = null;
			setDragging(false);
			setDismissed(true);
		};
		window.addEventListener("blur", dismiss);
		return () => window.removeEventListener("blur", dismiss);
	}, []);
	const endDrag = (event: PointerEvent<HTMLInputElement>) => {
		if (dragPointer.current !== event.pointerId) return;
		dragPointer.current = null;
		setDragging(false);
		const inside =
			event.type === "pointerup" &&
			volumeRef.current?.contains(document.elementFromPoint(event.clientX, event.clientY));
		setDismissed(!inside);
	};
	const silent = muted || value === 0;
	const volume = muted ? 0 : value;
	return (
		<div
			ref={volumeRef}
			className="kub-player-volume"
			data-player-no-drag
			data-dismissed={dismissed}
			data-dragging={dragging}
			onPointerEnter={() => setDismissed(false)}
			onPointerLeave={() => {
				if (dragPointer.current === null) setDismissed(true);
			}}
			onFocus={() => setDismissed(false)}
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					event.currentTarget.querySelector("button")?.focus();
					setDismissed(true);
				}
			}}
		>
			<button aria-label={silent ? "음소거 해제" : "음소거"} aria-pressed={silent} onClick={onMute}>
				{silent ? <VolumeX /> : <Volume2 />}
			</button>
			<div className="kub-player-volume-popup">
				<div className="kub-player-volume-slider">
					<input
						name="kub-player-volume"
						aria-label="볼륨"
						aria-orientation="vertical"
						aria-valuetext={`${volume}%`}
						type="range"
						min={0}
						max={100}
						step={1}
						value={volume}
						style={{ "--kub-range-fill": `${volume}%` } as CSSProperties}
						onPointerDown={(event) => {
							if (!event.isPrimary || event.button !== 0) return;
							dragPointer.current = event.pointerId;
							setDragging(true);
							setDismissed(false);
							event.currentTarget.setPointerCapture(event.pointerId);
						}}
						onPointerUp={endDrag}
						onPointerCancel={endDrag}
						onLostPointerCapture={endDrag}
						onChange={(event) => onChange(Number(event.target.value))}
					/>
					<output aria-hidden="true">{volume}%</output>
				</div>
			</div>
		</div>
	);
}

export function QueuePlayer({ layout, onClose }: { layout: ReturnType<typeof usePlayerLayout>; onClose: () => void }) {
	const state = usePlayerStore();
	const playback = useQueuePlayback(layout.mobile);
	const menuRef = useRef<HTMLDetailsElement>(null);
	const track = state.queue.find((item) => item.id === state.currentId);
	const showThumbnail = !layout.mobile && !!track && !state.playing && !state.wantPlay;
	const togglePlayback = () => {
		playback.toggle();
	};
	const playLabel = playback.loading
		? playback.ready && state.wantPlay
			? "불러오는 중 · 일시정지"
			: "영상 준비 중"
		: state.playing
			? "일시정지"
			: playback.error
				? "다시 재생"
				: "재생";
	const { elapsed, total } = playbackRange(track, state.position, playback.duration);
	// 조금이라도 들은 곡은 먼저 처음으로 돌아가고, 한 번 더 누르면 이전 곡으로 간다.
	const restart = elapsed > 3;
	const hasNext =
		state.queue.length > 0 &&
		(state.repeat === "all" ||
			(state.shuffle
				? state.queue.some((item) => !state.visited.includes(item.id))
				: state.queue.findIndex((item) => item.id === state.currentId) < state.queue.length - 1));
	const repeatLabel = state.repeat === "off" ? "반복 끔" : state.repeat === "one" ? "한 곡 반복" : "전체 반복";
	const cycleRepeat = () =>
		usePlayerStore.setState({ repeat: state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off" });
	const toggleShuffle = () =>
		usePlayerStore.setState({ shuffle: !state.shuffle, visited: state.currentId ? [state.currentId] : [] });
	// 작은 바에는 셔플·반복 버튼을 놓을 자리가 없어 설정에 둔다.
	const miniBar = !layout.mobile && layout.compact && layout.dock !== "bottom";
	const youtubeUrl = track && `https://www.youtube.com/watch?v=${track.videoId}&t=${Math.floor(state.position)}s`;
	const resizeEdges = layout.mobile || (!track && !layout.compact)
		? []
		: layout.dock === "bottom"
			? (["top"] as const)
			: layout.compact
				? []
				: layout.dock === "floating"
					? (["left", "right", "top", "bottom", "bottom-left", "bottom-right"] as const)
					// 옆에 붙였을 때는 화면 안쪽 테두리로만 너비를 바꾼다.
					: ([layout.dock === "left" ? "right" : "left", "top", "bottom"] as const);
	useEffect(() => {
		if (
			state.open &&
			layout.mobile &&
			layout.dock === "expanded" &&
			!layout.compact &&
			!layout.panelRef.current?.contains(document.activeElement)
		) {
			layout.panelRef.current?.querySelector<HTMLButtonElement>(".kub-player-expand")?.focus({ preventScroll: true });
		}
	}, [state.open, layout.mobile, layout.dock, layout.compact, layout.panelRef]);

	useEffect(() => {
		const closeMenu = (event: Event) => {
			const menu = menuRef.current;
			if (menu?.open && !(event.target instanceof Node && menu.contains(event.target))) menu.open = false;
		};
		document.addEventListener("pointerdown", closeMenu, true);
		document.addEventListener("focusin", closeMenu);
		// 유튜브 영상을 누르면 이 페이지에는 창을 벗어난 것으로만 전달된다.
		window.addEventListener("blur", closeMenu);
		return () => {
			document.removeEventListener("pointerdown", closeMenu, true);
			document.removeEventListener("focusin", closeMenu);
			window.removeEventListener("blur", closeMenu);
		};
	}, []);

	return (
		<>
			{layout.candidate && (
				<div className="kub-dock-preview" data-dock={layout.candidate} aria-hidden="true">
					여기에 놓아 고정
				</div>
			)}
			<section
				ref={layout.panelRef}
				className="kub-player"
				style={{ ...layout.panelStyle, "--kub-bar-height": `${layout.panelStyle.height}px` } as CSSProperties}
				data-dock={layout.dock}
				data-mobile={layout.mobile}
				data-mobile-video={layout.mobileVideoVisible}
				data-moving={layout.moving}
				data-compact={layout.compact}
				data-list-above={layout.listAbove}
				data-empty={!track}
				hidden={!state.open}
				aria-label="영상 플레이어"
				onKeyDown={(event) => event.stopPropagation()}
				onPointerDown={(event) => {
					if (layout.compact) layout.begin(event);
				}}
			>
				<header
					className="kub-player-header"
					onPointerDown={(event) => {
						if (!layout.compact) layout.begin(event);
					}}
				>
					<GripHorizontal aria-hidden="true" />
					<strong>쿠비 플레이어</strong>
					{!layout.mobile && (
						<VolumeControl value={state.volume} muted={state.muted} onMute={playback.mute} onChange={playback.volume} />
					)}
					{!layout.mobile && layout.compact && (
						<button
							className="kub-tip"
							aria-label={layout.listOpen ? "대기열 접기" : "대기열 펼치기"}
							aria-expanded={layout.listOpen}
							onClick={layout.toggleList}
						>
							<ListMusic />
						</button>
					)}
					{layout.mobile ? (
						youtubeUrl && (
							<a className="kub-player-youtube" href={youtubeUrl} target="_blank" rel="noopener noreferrer" aria-label="YouTube에서 열기">
								<ExternalLink aria-hidden="true" />
							</a>
						)
					) : (
						<details
							ref={menuRef}
							className="kub-player-menu"
							onKeyDown={(event) => {
								if (event.key === "Escape") {
									event.preventDefault();
									event.currentTarget.open = false;
									event.currentTarget.querySelector("summary")?.focus();
								}
							}}
						>
							<summary className="kub-tip" aria-label="플레이어 설정">
								<MoreHorizontal />
							</summary>
							<div className="kub-player-menu-content">
								<label>
									배치{" "}
									<select
										name="kub-player-dock"
										aria-label="플레이어 배치"
										value={layout.dock}
										onChange={(event) => layout.place(event.target.value)}
									>
										<option value="floating">떠 있기</option>
										<option value="left">왼쪽</option>
										<option value="right">오른쪽</option>
										<option value="bottom">하단</option>
									</select>
								</label>
								<button onClick={layout.reset}>
									<RotateCcw />
									크기/위치 초기화
								</button>
								{miniBar && (
									<>
										<button aria-pressed={state.shuffle} onClick={toggleShuffle}>
											<Shuffle />
											셔플 {state.shuffle ? "켬" : "끔"}
										</button>
										<button aria-label={`반복 재생: ${repeatLabel}`} aria-pressed={state.repeat !== "off"} onClick={cycleRepeat}>
											{state.repeat === "one" ? <Repeat1 /> : <Repeat />}
											{repeatLabel}
										</button>
									</>
								)}
								{youtubeUrl && (
									<a href={youtubeUrl} target="_blank" rel="noopener noreferrer">
										<ExternalLink aria-hidden="true" />
										YouTube에서 열기
									</a>
								)}
							</div>
						</details>
					)}
					<button
						className="kub-player-expand kub-tip"
						aria-label={layout.compact ? "플레이어 펼치기" : layout.mobile ? "플레이어 접기" : "플레이어 최소화"}
						aria-expanded={!layout.compact}
						onClick={() => {
							if (layout.dock === "bottom") layout.place(layout.mobile ? "expanded" : "floating");
							else layout.toggleMinimized();
						}}
					>
						{layout.mobile ? (
							layout.compact ? (
								<ChevronUp />
							) : (
								<ChevronDown />
							)
						) : layout.compact ? (
							<Maximize2 />
						) : (
							<Minimize2 />
						)}
					</button>
					<button className="kub-tip" aria-label="플레이어 닫기" onClick={onClose}>
						<X />
					</button>
				</header>
				{layout.compact && (playback.error || playback.longPlay) && (
					<div className="kub-player-alert" data-player-no-drag role="status">
						{playback.error ? (
							<>
								{playback.error} <button onClick={() => track && state.select(track.id)}>다시 시도</button>
							</>
						) : (
							<>
								종료 지점이 없는 곡을 5분 넘게 재생하고 있어요.{" "}
								<button onClick={playback.dismissLongPlay}>안내 닫기</button>
							</>
						)}
						{hasNext && <button onClick={() => state.next()}>다음 곡</button>}
					</div>
				)}
				<div className="kub-player-body">
					<div className="kub-player-media">
						<div
							className="kub-player-video"
							data-player-no-drag
							data-empty={!track}
							data-thumbnail={showThumbnail}
							aria-hidden={!track || (layout.mobile && !layout.mobileVideoVisible)}
							inert={!track || (layout.mobile && !layout.mobileVideoVisible)}
						>
							{(track || playback.ready) && (
								<YouTube
									opts={options}
									title="쿠비 노래 영상"
									onReady={playback.onReady}
									onStateChange={playback.onStateChange}
									onError={playback.onError}
								/>
							)}
							{showThumbnail && track && (
								<button
									className="kub-player-thumbnail"
									aria-label={`${track.title} 재생`}
									disabled={!playback.ready || playback.loading}
									onClick={togglePlayback}
								>
									<VideoImage key={track.videoId} src={`https://i.ytimg.com/vi/${track.videoId}/sddefault.jpg`} size="sddefault" />
								</button>
							)}
						</div>
						<div
							className="kub-player-now"
							onPointerDown={(event) => {
								if (!layout.compact) layout.begin(event);
							}}
							title={track && `${track.title} · ${track.artist}`}
						>
							<strong>{track?.title ?? "아직 담긴 노래가 없어요"}</strong>
							{track ? (
								<small>
									{layout.compact &&
										(playback.hint ? (
											<span className="kub-now-hint">{playback.hint}</span>
										) : (
											<span className="kub-now-time">
												{formatPlaybackTime(elapsed)} / {total}
											</span>
										))}
									<span className="kub-now-artist">
										{track.artist} · {formatDateToYYYYMMDD(track.sungAt)}
									</span>
								</small>
							) : (
								<small>곡 옆의 + 를 누르면 담겨요</small>
							)}
							{track && !layout.compact && (
								<p className="kub-player-hint" role="status">
									{playback.hint}
								</p>
							)}
							{playback.error && (
								<p role="alert">
									{playback.error} <button onClick={() => track && state.select(track.id)}>다시 시도</button>
								</p>
							)}
							{playback.longPlay && (
								<div className="kub-player-note" role="status">
									종료 지점이 없는 곡을 5분 넘게 재생하고 있어요.{" "}
									{hasNext && <button onClick={() => state.next()}>다음 곡</button>}{" "}
									<button onClick={playback.dismissLongPlay}>안내 닫기</button>
								</div>
							)}
						</div>
						<div className="kub-player-controls">
							<PlayerTimeline
								key={track?.id ?? "empty"}
								track={track}
								duration={playback.duration}
								position={state.position}
								ready={playback.ready}
								onSeek={playback.seek}
							/>
							<div className="kub-player-buttons">
								<button className="kub-tip" data-control="shuffle" aria-label={state.shuffle ? "셔플 켬" : "셔플 끔"} aria-pressed={state.shuffle} onClick={toggleShuffle}>
									<Shuffle />
								</button>
								<button
									className="kub-tip"
									data-control="previous"
									aria-label={restart ? "처음부터 다시 듣기" : "이전 곡"}
									disabled={!track}
									onClick={() => (restart && track ? playback.seek(track.start) : state.previous())}
								>
									<SkipBack />
								</button>
								<button
									className="kub-player-play kub-tip"
									aria-label={playLabel}
									aria-busy={playback.loading}
									disabled={!track || !playback.ready || (playback.loading && !state.wantPlay)}
									onClick={togglePlayback}
								>
									{playback.loading ? (
										<LoaderCircle className="kub-player-loading" aria-hidden="true" />
									) : state.playing ? (
										<Pause />
									) : (
										<Play />
									)}
								</button>
								<button className="kub-tip" data-control="next" aria-label="다음 곡" disabled={!hasNext} onClick={() => state.next()}>
									<SkipForward />
								</button>
								<button className="kub-tip" data-control="repeat" aria-label={repeatLabel} aria-pressed={state.repeat !== "off"} onClick={cycleRepeat}>
									{state.repeat === "one" ? <Repeat1 /> : <Repeat />}
								</button>
							</div>
						</div>
					</div>
					<div
						className="kub-player-library"
						data-player-no-drag
						hidden={layout.compact && (layout.mobile || !layout.listOpen)}
					>
						<PlayerLibrary />
					</div>
				</div>
				{resizeEdges.map((edge) => (
					<div
						key={edge}
						className="kub-player-resize"
						data-edge={edge}
						role="separator"
						aria-label={resizeLabels[edge]}
						aria-orientation={edge === "top" || edge === "bottom" ? "horizontal" : "vertical"}
						tabIndex={0}
						onPointerDown={(event) => layout.begin(event, edge)}
						onKeyDown={(event) => {
							const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
							const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
							if (
								(!horizontal && !vertical) ||
								((edge === "left" || edge === "right") && !horizontal) ||
								((edge === "top" || edge === "bottom") && !vertical)
							)
								return;
							event.preventDefault();
							const targetEdge = edge === "bottom-left" || edge === "bottom-right"
								? (horizontal ? (edge === "bottom-left" ? "left" : "right") : "bottom")
								: edge;
							const grow = event.key === resizeGrowKey[targetEdge];
							layout.resizeBy(targetEdge, grow ? 20 : -20);
						}}
					/>
				))}
			</section>
		</>
	);
}

