import { useEffect, useState } from "react";
import { Popover, Portal } from "@chakra-ui/react";
import { ArrowUpRight, Check, Minus, Music2, Play, Plus, X } from "lucide-react";
import { formatPlaybackTime, type QueueTrack } from "../../lib/player";
import { usePlayerStore } from "../../store/usePlayerStore";

// 영상 카드 썸네일 위의 노래 수 배지와, 누르면 열리는 등록된 노래 목록
// direct: 한 곡짜리 커버 영상처럼 목록 없이 바로 재생한다. 두 곡 이상이면 목록을 연다.
export function VideoSongs({
	tracks,
	videoTitle,
	direct = false,
}: {
	tracks: QueueTrack[];
	videoTitle: string;
	direct?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const [portalContainer, setPortalContainer] = useState<{ current: HTMLElement } | null>(null);
	const queue = usePlayerStore((state) => state.queue);
	const add = usePlayerStore((state) => state.add);
	const remove = usePlayerStore((state) => state.remove);
	useEffect(() => {
		const container = document.getElementById("kub-music-room");
		if (container) setPortalContainer({ current: container });
	}, []);

	if (!tracks.length) return null;
	if (direct && tracks.length === 1) {
		const [track] = tracks;
		return (
			<button className="kub-video-song-badge" aria-label={`${track.title} 바로 재생`} onClick={() => add(track, true)}>
				<Music2 aria-hidden="true" />
				재생
			</button>
		);
	}

	return (
		<Popover.Root
			unstyled
			open={open}
			lazyMount
			unmountOnExit
			onOpenChange={({ open: next }) => setOpen(next)}
			closeOnInteractOutside
			closeOnEscape
			positioning={{
				placement: "bottom-start",
				strategy: "fixed",
				gutter: 8,
				overflowPadding: 12,
				flip: true,
				slide: true,
			}}
		>
			<Popover.Trigger asChild>
				<button className="kub-video-song-badge" aria-label={`등록된 노래 ${tracks.length}곡 보기`}>
					<Music2 aria-hidden="true" />
					{tracks.length}곡
				</button>
			</Popover.Trigger>
			{portalContainer && (
				<Portal container={portalContainer}>
					<Popover.Positioner className="kub-video-songs-positioner">
						<Popover.Content className="kub-popover kub-video-songs-popover">
							<header className="kub-video-songs-header">
								<div>
									<Popover.Title className="kub-video-songs-title">
										<Music2 size={17} aria-hidden="true" />
										등록된 노래 <span>{tracks.length}곡</span>
									</Popover.Title>
									<Popover.Description className="kub-video-songs-description">{videoTitle}</Popover.Description>
								</div>
								<Popover.CloseTrigger asChild>
									<button className="kub-icon-button kub-video-songs-close" aria-label="등록된 노래 닫기">
										<X size={18} />
									</button>
								</Popover.CloseTrigger>
							</header>
							<ul className="kub-histories kub-video-song-list">
								{tracks.map((track) => {
									const added = queue.some((entry) => entry.id === track.id);
									const memo = track.memo?.split("/").slice(1).join("/").trim();
									return (
										<li key={track.id} className="kub-history-row">
											<button
												className="kub-video-link"
												onClick={() => {
													add(track, true);
													setOpen(false);
												}}
											>
												<Play className="kub-play-icon" aria-hidden="true" />
												<span>
													<strong>{track.title}</strong>
													<small>{track.artist}</small>
													{memo && <small className="kub-video-song-memo">{memo}</small>}
												</span>
											</button>
											<a
												className="kub-history-external"
												href={`https://www.youtube.com/watch?v=${track.videoId}&t=${Math.floor(track.start)}s`}
												target="_blank"
												rel="noopener noreferrer"
												aria-label={`${track.title} · ${formatPlaybackTime(track.start)} 영상 새 탭에서 열기`}
												title="YouTube 새 탭에서 열기"
											>
												<ArrowUpRight size={18} aria-hidden="true" />
											</a>
											<button
												className="kub-history-add"
												aria-label={`${track.title} · ${formatPlaybackTime(track.start)} ${added ? "대기열에서 제외" : "대기열에 담기"}`}
												title={added ? "대기열에서 제외" : "대기열에 담기"}
												aria-pressed={added}
												onClick={() => {
													if (added) remove(track.id);
													else add(track);
												}}
											>
												{added ? (
													<>
														<Check className="kub-history-check-icon" aria-hidden="true" />
														<Minus className="kub-history-remove-icon" aria-hidden="true" />
													</>
												) : (
													<Plus size={18} aria-hidden="true" />
												)}
											</button>
										</li>
									);
								})}
							</ul>
							<p className="kub-video-songs-notice">곡을 누르면 바로 재생 | ↗ 새 탭 열기 | + 대기열 담기</p>
						</Popover.Content>
					</Popover.Positioner>
				</Portal>
			)}
		</Popover.Root>
	);
}

