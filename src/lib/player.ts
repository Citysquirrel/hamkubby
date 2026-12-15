import type { HamkubbySongHistoryModel, Song } from "../config/types";

export interface QueueTrack {
	id: string;
	videoId: string;
	title: string;
	artist: string;
	sungAt: string;
	memo?: string;
	start: number;
	end: number | null;
}

export interface SavedPlaylist {
	id: string;
	name: string;
	tracks: QueueTrack[];
}

export function isQueueTrack(value: unknown): value is QueueTrack {
	if (!value || typeof value !== "object") return false;
	const track = value as QueueTrack;
	return [track.id, track.title, track.artist, track.sungAt].every((item) => typeof item === "string") &&
		(track.memo === undefined || typeof track.memo === "string") &&
		typeof track.videoId === "string" && /^[\w-]{11}$/.test(track.videoId) &&
		Number.isFinite(track.start) && track.start >= 0 &&
		(track.end === null || (Number.isFinite(track.end) && track.end > track.start));
}

export function toQueueTrack(song: Song, history: HamkubbySongHistoryModel): QueueTrack | null {
	const track: QueueTrack = {
		id: JSON.stringify([song.syncId ?? song.id ?? [song.title, song.artist], history.historyId || history.id,
			history.youtubeVideoId, history.start ?? 0, history.end, history.sungAt]),
		videoId: history.youtubeVideoId,
		title: song.title,
		artist: song.artist,
		sungAt: history.sungAt,
		memo: history.memo ?? undefined,
		start: history.start ?? 0,
		end: history.end ?? null,
	};
	return isQueueTrack(track) ? track : null;
}

export function appendTracks(queue: QueueTrack[], tracks: QueueTrack[]): QueueTrack[] {
	const seen = new Set(queue.map((track) => track.id));
	return [...queue, ...tracks.filter((track) => {
		if (!isQueueTrack(track) || seen.has(track.id)) return false;
		seen.add(track.id);
		return true;
	})];
}

export function moveTrack(tracks: QueueTrack[], id: string, offset: number): QueueTrack[] {
	const index = tracks.findIndex((track) => track.id === id);
	const target = index + offset;
	if (index < 0 || target < 0 || target >= tracks.length) return tracks;
	const next = [...tracks];
	next.splice(target, 0, ...next.splice(index, 1));
	return next;
}

export function formatPlaybackTime(seconds: number): string {
	const value = Math.max(0, Math.floor(seconds || 0));
	const hours = Math.floor(value / 3600);
	const minutes = Math.floor(value / 60) % 60;
	const time = `${hours > 0 ? String(minutes).padStart(2, "0") : minutes}:${String(value % 60).padStart(2, "0")}`;
	return hours > 0 ? `${hours}:${time}` : time;
}

export const defaultListName = "내 대기열";

// 같은 이름의 저장 목록이 있으면 뒤에 2, 3…을 붙인다.
export function uniqueListName(name: string, taken: string[]) {
	const names = new Set(taken);
	if (!names.has(name)) return name;
	let number = 2;
	while (names.has(`${name} ${number}`)) number++;
	return `${name} ${number}`;
}

// 이보다 긴 범위는 노래 한 곡이 아니라 다시보기 같은 긴 영상으로 본다.
const songLengthLimit = 10 * 60;

export function playbackRange(track: QueueTrack | undefined, position: number, duration: number) {
	const start = track?.start ?? 0;
	// 끝 시간이 없는 기록은 원본 영상의 끝까지를 범위로 쓴다.
	const end = Math.min(track?.end ?? Infinity, duration || track?.end || start);
	const span = Math.max(0, end - start);
	// 끝 시간이 없는데 범위가 길면 남은 영상 길이를 노래 길이처럼 보이지 않게 한다.
	const unknownEnd = track?.end === null && span > songLengthLimit;
	return {
		start,
		end,
		span,
		elapsed: Math.max(0, Math.min(position, end) - start),
		total: unknownEnd ? "끝 미등록" : span ? formatPlaybackTime(span) : "--:--",
	};
}
