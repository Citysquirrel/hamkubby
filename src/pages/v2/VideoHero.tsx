import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import {
	formatRemainingTime,
	formatYoutubeDuration,
	getRecentYoutubeUploadLabel,
	getYoutubeHypeDeadline,
	getYoutubeHypeReset,
	type YoutubeVideo,
} from "../../lib/youtube";
import { VideoImage, youtubeThumbnailUrl } from "./VideoImage";

const publishedDate = new Intl.DateTimeFormat("ko-KR", {
	timeZone: "Asia/Seoul",
	year: "numeric",
	month: "numeric",
	day: "numeric",
});
const hypeDate = new Intl.DateTimeFormat("ko-KR", {
	timeZone: "Asia/Seoul",
	month: "numeric",
	day: "numeric",
	weekday: "short",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

function HypeRequest({ deadline }: { deadline: Date }) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const refreshNow = () => setNow(Date.now());
		const onVisible = () => {
			if (document.visibilityState === "visible") refreshNow();
		};
		const timer = setInterval(refreshNow, 1000);
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", onVisible);
		};
	}, []);
	const reset = getYoutubeHypeReset(now);
	const remainingMs = deadline.getTime() - now;
	return (
		<aside className="kub-video-hype" aria-label="하이프 안내">
			<p className="kub-video-hype-message">{reset.message}</p>
			<dl>
				<div data-soon={remainingMs <= 86400000}>
					<dt>이 영상 하이프 마감</dt>
					<dd>
						<time dateTime={deadline.toISOString()}>{hypeDate.format(deadline)}</time>
						<strong>{formatRemainingTime(remainingMs)} 남음</strong>
					</dd>
				</div>
				{reset.upcoming && (
					<div data-soon={reset.soon}>
						<dt>무료 하이프 충전</dt>
						<dd>
							<time dateTime={reset.resetAt.toISOString()}>{hypeDate.format(reset.resetAt)}</time>
							<strong>{reset.remaining} 남음</strong>
						</dd>
					</div>
				)}
			</dl>
		</aside>
	);
}

// 선택한 영상을 0으로 두고 나머지를 좌우에 번갈아 쌓이도록 순환 거리를 구한다.
function stackOffset(index: number, current: number, count: number) {
	const distance = (index - current + count) % count;
	return distance > count / 2 ? distance - count : distance;
}

// 캐러셀이 화면 위쪽에 닿기 전에는 1, 윗선을 화면 위에 맞추며 줄어드는 동안 0까지 내려가는 값을 --near로 넣는다.
function useScrollShrink(ref: RefObject<HTMLElement | null>) {
	useEffect(() => {
		const element = ref.current;
		if (!element?.parentElement) return;
		const container = element.parentElement;
		let frame = 0;
		const update = () => {
			frame = 0;
			// 크기가 바뀌는 요소 대신 부모 위치로 재서 계산이 흔들리지 않게 한다.
			const bottom = container.getBoundingClientRect().top + element.offsetHeight;
			const progress = Math.min(1, Math.max(0, (bottom / element.offsetHeight - 0.86) / 0.44));
			// 시작과 끝이 느린 곡선(smoothstep)
			element.style.setProperty("--near", (progress * progress * (3 - 2 * progress)).toFixed(3));
		};
		const schedule = () => {
			frame ||= requestAnimationFrame(update);
		};
		update();
		const observer = new ResizeObserver(schedule);
		observer.observe(document.body);
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
		};
	}, [ref]);
}

export function VideoHero({
	videos,
	now,
}: {
	videos: YoutubeVideo[];
	now: number;
}) {
	// 직접 고르기 전에는 새 영상이 올라왔을 때 항상 최신 영상을 보여준다.
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const stackRef = useRef<HTMLUListElement>(null);
	const drag = useRef<{ id: number; x: number } | null>(null);
	const dragged = useRef(false);
	const current = Math.max(
		0,
		videos.findIndex((video) => video.id === selectedId),
	);
	const video = videos[current];
	const count = videos.length;
	const url = `https://www.youtube.com/watch?v=${video.id}`;
	useScrollShrink(stackRef);
	const uploadLabel = getRecentYoutubeUploadLabel(video, now);
	const hypeDeadline = getYoutubeHypeDeadline(video, now);

	const select = (index: number) => setSelectedId(videos[(index + count) % count].id);
	const onKeyDown = (event: KeyboardEvent) => {
		if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
		event.preventDefault();
		const next = (current + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
		select(next);
		// 썸네일에 있던 포커스는 새로 앞에 온 썸네일로 옮긴다.
		if (stackRef.current?.contains(document.activeElement))
			stackRef.current.children[next].querySelector("a")?.focus({ preventScroll: true });
	};
	const onPointerDown = (event: PointerEvent) => {
		dragged.current = false;
		if (count > 1 && event.isPrimary && event.button === 0) drag.current = { id: event.pointerId, x: event.clientX };
	};
	const onPointerMove = (event: PointerEvent) => {
		if (drag.current?.id !== event.pointerId) return;
		const distance = event.clientX - drag.current.x;
		if (Math.abs(distance) < 8 && !dragged.current) return;
		dragged.current = true;
		stackRef.current?.setAttribute("data-dragging", "true");
		stackRef.current?.style.setProperty("--drag", `${distance * 0.4}px`);
	};
	const endDrag = (event: PointerEvent) => {
		if (drag.current?.id !== event.pointerId) return;
		const distance = event.clientX - drag.current.x;
		drag.current = null;
		stackRef.current?.removeAttribute("data-dragging");
		stackRef.current?.style.removeProperty("--drag");
		if (event.type !== "pointercancel" && Math.abs(distance) >= 40) select(current + (distance < 0 ? 1 : -1));
	};

	return (
		<section className="kub-video-hero" aria-label="본채널 최신 영상" aria-roledescription="캐러셀">
			<div className="kub-video-hero-ambience" aria-hidden="true">
				{videos.map((item) => (
					<img
						key={item.id}
						src={youtubeThumbnailUrl(item.thumbnailUrl, "mqdefault")}
						data-active={item.id === video.id}
						alt=""
						decoding="async"
					/>
				))}
			</div>
			<div className="kub-video-stage" onKeyDown={onKeyDown}>
				<ul
					ref={stackRef}
					className="kub-video-stack"
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={endDrag}
					onPointerCancel={endDrag}
					onPointerLeave={endDrag}
				>
					{videos.map((item, index) => {
						const offset = stackOffset(index, current, count);
						const active = offset === 0;
						const duration = formatYoutubeDuration(item.duration);
						return (
							<li
								key={item.id}
								data-active={active}
								style={
									{
										"--side": Math.sign(offset),
										"--depth": Math.abs(offset),
										zIndex: count - Math.abs(offset),
									} as CSSProperties
								}
							>
								<a
									className="kub-video-thumbnail"
									href={`https://www.youtube.com/watch?v=${item.id}`}
									target="_blank"
									rel="noopener noreferrer"
									draggable={false}
									tabIndex={active ? undefined : -1}
									aria-label={active ? `${item.title} YouTube에서 열기` : `${item.title} 앞으로 가져오기`}
									onClick={(event) => {
										if (dragged.current) event.preventDefault();
										else if (!active) {
											event.preventDefault();
											select(index);
										}
									}}
								>
									<VideoImage src={item.thumbnailUrl} size="sddefault" />
									<span className="kub-video-play">
										<Play size={21} fill="currentColor" aria-hidden="true" />
									</span>
									{duration && <span className="kub-video-duration">{duration}</span>}
								</a>
							</li>
						);
					})}
				</ul>
				{count > 1 && (
					<div className="kub-video-pager" role="group" aria-label="최신 영상 넘기기">
						<button className="kub-icon-button" aria-label="이전 영상" onClick={() => select(current - 1)}>
							<ChevronLeft aria-hidden="true" />
						</button>
						{videos.map((item, index) => (
							<button
								key={item.id}
								className="kub-video-dot"
								aria-label={`${index + 1}번째 영상: ${item.title}`}
								aria-current={index === current || undefined}
								onClick={() => select(index)}
							/>
						))}
						<button className="kub-icon-button" aria-label="다음 영상" onClick={() => select(current + 1)}>
							<ChevronRight aria-hidden="true" />
						</button>
					</div>
				)}
			</div>
			<div className="kub-video-hero-body" key={video.id}>
				<p className="kub-video-hero-meta">
					{uploadLabel ? (
						<time className="kub-video-hero-fresh" dateTime={video.publishedAt}>
							{uploadLabel.replace(/^1일 전$/, "어제")} 올라왔어요
						</time>
					) : (
						<time dateTime={video.publishedAt}>{publishedDate.format(new Date(video.publishedAt))}</time>
					)}
					{video.viewCount != null && <span>조회수 {BigInt(video.viewCount).toLocaleString("ko-KR")}회</span>}
				</p>
				<h2>
					<a href={url} target="_blank" rel="noopener noreferrer" title={video.title}>
						{video.title}
					</a>
				</h2>
				{hypeDeadline && <HypeRequest deadline={hypeDeadline} />}
			</div>
		</section>
	);
}

