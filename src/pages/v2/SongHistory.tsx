import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, Minus, Play, Plus, Search, Star, X } from "lucide-react";
import type { HamkubbySongHistoryModel, Song } from "../../config/types";
import { formatDateToYYYYMMDD } from "../../lib/date";
import { normalizeKeyword } from "../../lib/search";
import { formatSungDate, starredPriority } from "../../lib/songbook";
import { usePlayerStore } from "../../store/usePlayerStore";
import { toQueueTrack, type QueueTrack } from "../../lib/player";

const previewLimit = 5;
type HistorySort = "recommended" | "newest" | "oldest";

export function QueueToggle({ track, label }: { track: QueueTrack | null; label: string }) {
	const added = usePlayerStore((state) => !!track && state.queue.some((entry) => entry.id === track.id));
	const add = usePlayerStore((state) => state.add);
	const remove = usePlayerStore((state) => state.remove);
	return (
		<button
			className="kub-history-add"
			aria-label={`${label} 영상 ${added ? "대기열에서 제외" : "대기열에 담기"}`}
			title={added ? "대기열에서 제외" : "대기열에 담기"}
			aria-pressed={added}
			disabled={!track}
			onClick={() => {
				if (!track) return;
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
				<Plus aria-hidden="true" />
			)}
		</button>
	);
}

function HistoryItems({
	song,
	items,
	onPlay,
}: {
	song: Song;
	items: HamkubbySongHistoryModel[];
	onPlay: (item: HamkubbySongHistoryModel) => void;
}) {
	return (
		<ul className="kub-records">
			{items.map((item) => {
				const track = toQueueTrack(song, item);
				const date = formatDateToYYYYMMDD(item.sungAt);
				return (
					<li key={item.id}>
						<button className="kub-record-main" disabled={!track} onClick={() => onPlay(item)}>
							<Play aria-hidden="true" />
							<time dateTime={date} title={date}>
								{formatSungDate(item.sungAt, true)}
							</time>
							<span className="kub-record-memo">
								{!item.youtubeVideoId
									? "등록된 영상이 없어요"
									: !track
										? "재생 구간 정보가 올바르지 않아요"
										: item.memo || "영상 재생"}{" "}
								{item.priority === starredPriority && (
									<span className="kub-record-mark kub-record-star">
										<Star aria-hidden="true" />
										추천
									</span>
								)}{" "}
								{item.is3dRendered === true && <span className="kub-record-mark kub-record-3d">3D</span>}
							</span>
						</button>
						{track && (
							<a
								className="kub-record-action"
								href={`https://www.youtube.com/watch?v=${track.videoId}&t=${Math.floor(track.start)}s`}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`${song.title} · ${date} 영상 새 탭에서 열기`}
								title="YouTube 새 탭에서 열기"
							>
								<ArrowUpRight aria-hidden="true" />
							</a>
						)}
						<QueueToggle track={track} label={date} />
					</li>
				);
			})}
		</ul>
	);
}

function HistoryDialog({
	song,
	items,
	onClose,
	onPlay,
}: {
	song: Song;
	items: HamkubbySongHistoryModel[];
	onClose: () => void;
	onPlay: (item: HamkubbySongHistoryModel) => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const searchRef = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState("");
	const [sort, setSort] = useState<HistorySort>("recommended");
	const results = useMemo(() => {
		const keyword = normalizeKeyword(query);
		const filtered = items.filter((item) => {
			const date = formatDateToYYYYMMDD(item.sungAt);
			const [, month, day] = date.split("-").map(Number);
			// 2026-12-01, 12. 1. 두 표기로 모두 찾는다.
			return normalizeKeyword(`${date} ${month}. ${day}. ${item.memo ?? ""}`).includes(keyword);
		});
		if (sort === "recommended") return filtered;
		return filtered.sort(
			(a, b) => (new Date(a.sungAt).getTime() - new Date(b.sungAt).getTime()) * (sort === "oldest" ? 1 : -1),
		);
	}, [items, query, sort]);

	useEffect(() => {
		const dialog = dialogRef.current;
		const overflow = document.body.style.overflow;
		dialog?.showModal();
		searchRef.current?.focus();
		document.body.style.overflow = "hidden";
		return () => {
			dialog?.close();
			document.body.style.overflow = overflow;
		};
	}, []);

	return (
		<dialog
			ref={dialogRef}
			className="kub-dialog kub-history-dialog"
			aria-labelledby="kub-history-title"
			onClose={onClose}
			onKeyDown={(event) => {
				event.stopPropagation();
				if (event.key === "Escape" && !event.nativeEvent.isComposing) {
					event.preventDefault();
					event.currentTarget.close();
				}
			}}
			onClick={(event) => {
				if (event.target !== event.currentTarget) return;
				const rect = event.currentTarget.getBoundingClientRect();
				if (
					event.clientX < rect.left ||
					event.clientX > rect.right ||
					event.clientY < rect.top ||
					event.clientY > rect.bottom
				)
					event.currentTarget.close();
			}}
		>
			<header className="kub-dialog-header kub-history-header">
				<div>
					<h2 id="kub-history-title">방송 기록</h2>
					<p>
						{song.title} · {song.artist}
					</p>
				</div>
				<button className="kub-history-close kub-icon-button" aria-label="방송 기록 닫기" onClick={() => dialogRef.current?.close()}>
					<X />
				</button>
			</header>
			<div className="kub-history-controls">
				<label className="kub-history-search">
					<Search aria-hidden="true" />
					<input
						ref={searchRef}
						type="search"
						name="kub-history-search"
						autoComplete="off"
						aria-label="방송 날짜, 메모 검색"
						placeholder="날짜, 메모 검색"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
					/>
				</label>
				<span className="kub-select">
					<select
						className="kub-song-sort"
						name="kub-history-sort"
						aria-label="방송 기록 정렬"
						value={sort}
						onChange={(event) => setSort(event.target.value as HistorySort)}
					>
						<option value="recommended">추천순</option>
						<option value="newest">최신순</option>
						<option value="oldest">오래된순</option>
					</select>
					<ChevronDown aria-hidden="true" />
				</span>
			</div>
			<p className="kub-history-count" role="status">
				{results.length} / {items.length} 곡
			</p>
			<div className="kub-history-results">
				{results.length ? (
					<HistoryItems
						song={song}
						items={results}
						onPlay={(item) => {
							dialogRef.current?.close();
							onPlay(item);
						}}
					/>
				) : (
					<p className="kub-history-empty">일치하는 방송 기록이 없어요.</p>
				)}
			</div>
		</dialog>
	);
}

export function SongHistory({ song, children }: { song: Song; children?: ReactNode }) {
	const add = usePlayerStore((state) => state.add);
	const [open, setOpen] = useState(false);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const histories = useMemo(
		() =>
			[...(song.song_histories ?? [])].sort((a, b) => {
				const starred = Number(b.priority === starredPriority) - Number(a.priority === starredPriority);
				return starred || new Date(b.sungAt).getTime() - new Date(a.sungAt).getTime();
			}),
		[song.song_histories],
	);
	const play = (item: HamkubbySongHistoryModel) => {
		const track = toQueueTrack(song, item);
		if (track) add(track, true);
	};
	return (
		<section className="kub-song-records">
			<header>
				{histories.length ? (
					<h3>
						쿠비가 부른 영상 <small>{histories.length}</small>
					</h3>
				) : (
					<p>아직 등록된 노래 영상이 없어요.</p>
				)}
				{children}
			</header>
			{histories.length > 0 && (
				<HistoryItems song={song} items={histories.slice(0, previewLimit)} onPlay={play} />
			)}
			{histories.length > previewLimit && (
				<button ref={triggerRef} className="kub-history-more" aria-haspopup="dialog" onClick={() => setOpen(true)}>
					<Search aria-hidden="true" />
					방송 기록 {histories.length}개 전체 보기
				</button>
			)}
			{open && (
				<HistoryDialog
					song={song}
					items={histories}
					onClose={() => {
						setOpen(false);
						triggerRef.current?.focus({ preventScroll: true });
					}}
					onPlay={play}
				/>
			)}
		</section>
	);
}

