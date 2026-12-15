import { AppWindow, Check, Copy, ExternalLink, Play, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Song } from "../../config/types";
import { toQueueTrack } from "../../lib/player";
import { formatSungDate, lastSungAt, registeredKind, songKind, starredPriority, type FeaturedSong } from "../../lib/songbook";
import { usePlayerStore } from "../../store/usePlayerStore";
import { Lyrics } from "./Lyrics";
import { SongKnot } from "./Ornament";
import { SongHistory } from "./SongHistory";

// 태그와 장르의 색. 이용 안내의 범례도 같은 색을 쓴다.
export const tagTones: Record<string, string> = {
	"K-POP": "blue",
	"J-POP": "purple",
	POP: "pink",
	[registeredKind]: "green",
	일반곡: "slate",
	잘몰라: "amber",
	피토곡: "red",
	우엑곡: "olive",
};

function Highlight({ text, query }: { text: string; query: string }) {
	const term = query.trim();
	const index = term ? text.toLocaleLowerCase().indexOf(term.toLocaleLowerCase()) : -1;
	return index < 0 ? (
		text
	) : (
		<>
			{text.slice(0, index)}
			<mark>{text.slice(index, index + term.length)}</mark>
			{text.slice(index + term.length)}
		</>
	);
}

function SongDetail({ song, note, copyFailed }: { song: Song; note?: string; copyFailed: boolean }) {
	const copyRef = useRef<HTMLTextAreaElement>(null);
	useEffect(() => {
		if (!copyFailed) return;
		copyRef.current?.focus();
		copyRef.current?.select();
	}, [copyFailed]);
	const lyricsUrl = `https://www.google.com/search?q=${encodeURIComponent(`${song.artist} ${song.title} 가사`)}&udm=14`;
	return (
		<div className="kub-song-detail">
			<div>
				{note && <p className="kub-song-memo">{note}</p>}
				{copyFailed && (
					<label className="kub-copy-fallback">
						<span>문구를 선택해 직접 복사해 주세요.</span>
						<textarea ref={copyRef} name="kub-copy-text" readOnly rows={2} value={`${song.title} - ${song.artist}`} />
					</label>
				)}
				<SongHistory song={song}>
					<div className="kub-lyrics-links" role="group" aria-label="가사 찾아보기">
						<button
							type="button"
							aria-label="가사 찾기, 새 창으로 열기"
							onClick={() => window.open(lyricsUrl, "lyrics", "noopener,width=540,height=600")}
						>
							<AppWindow aria-hidden="true" />
							가사 찾기
						</button>
						<a
							className="kub-tip"
							href={lyricsUrl}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="가사를 새 탭으로 열기"
						>
							<ExternalLink aria-hidden="true" />
						</a>
					</div>
				</SongHistory>
				{song.lyric && <Lyrics text={song.lyric} />}
			</div>
		</div>
	);
}

export function SongRow({
	song,
	featured,
	query = "",
	open,
	copied,
	copyFailed,
	knotSwing,
	showCount,
	onToggle,
	onCopy,
}: {
	song: Song;
	featured?: FeaturedSong;
	query?: string;
	open: boolean;
	copied: boolean;
	copyFailed: boolean;
	knotSwing: number;
	showCount: boolean;
	onToggle: () => void;
	onCopy: () => void;
}) {
	const add = usePlayerStore((state) => state.add);
	const kind = songKind(song);
	const histories = song.song_histories ?? [];
	const unsure = histories.some((history) => history.memo?.includes("몰루"));
	const starred = histories.some((history) => history.priority === starredPriority);
	const featuredTrack = featured && toQueueTrack(song, featured.history);
	// 추천으로 나온 별표 곡은 곡 메모 대신 그 영상의 메모를 보여준다.
	const note = song.notes?.trim();
	const memo = featured?.starred ? (featured.memo ?? featured.history.memo?.trim()) : note;
	const label = [
		`${song.title} · ${song.artist} 상세 보기`,
		kind,
		starred && "추천 영상 있음",
		!starred && histories.length > 0 && "영상 있음",
		histories.length > 0 && `${histories.length}번 부름`,
		unsure && "잘 모르는 곡일 수 있어요",
	];

	return (
		<li className="kub-song" data-open={open}>
			{open && <SongKnot nudge={knotSwing} />}
			<div className="kub-song-row">
				<button className="kub-song-main" aria-label={label.filter(Boolean).join(" · ")} aria-expanded={open} onClick={onToggle}>
					<span className={`kub-tag kub-tag-${tagTones[kind] ?? "brown"}`}>{kind}</span>
					<span className="kub-song-info">
						<span className="kub-song-name">
							<Highlight text={song.title} query={query} />
							{/* 표시만 다음 줄로 떨어지지 않게 묶는 글자 */}
							{"\u2060"}
							{starred && (!featured || featured.starred) && (
								<span className="kub-song-mark kub-song-star" aria-hidden="true">
									<Star />
									<span>추천 영상 있음</span>
								</span>
							)}
							{unsure && (
								<span className="kub-song-mark" aria-hidden="true">
									<img src="/images/v2/kubby_idk.png" alt="" width={20} height={20} />
									<span>잘 모르는 곡일 수 있어요</span>
								</span>
							)}
						</span>
						{memo && (
							<span className="kub-song-memo">
								<Highlight text={memo} query={query} />
							</span>
						)}
						<span className="kub-song-artist">
							{song.genre && <span className={`kub-song-genre kub-tag-${tagTones[song.genre] ?? "brown"}`}>{song.genre}</span>}
							<Highlight text={song.artist} query={query} />
						</span>
					</span>
				</button>
				{featuredTrack && (
					<button
						className="kub-song-play kub-tip"
						aria-label={`${song.title} 영상 재생`}
						onClick={() => add(featuredTrack, true)}
					>
						<Play aria-hidden="true" />
					</button>
				)}
				{!open && histories.length > 0 && (
					<span className="kub-song-last">
						{formatSungDate(lastSungAt(song))}
						{showCount && (
							<small>
								{histories.length}번<span> 부름</span>
							</small>
						)}
					</span>
				)}
				<button className="kub-copy-icon" aria-label={`${song.title} 신청 문구 복사`} onClick={onCopy}>
					{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
					<span>
						{copied ? (
							"완료"
						) : (
							<>
								<span>신청 문구 </span>복사
							</>
						)}
					</span>
				</button>
			</div>
			{open && <SongDetail song={song} note={featured?.starred ? note : undefined} copyFailed={copyFailed} />}
		</li>
	);
}
