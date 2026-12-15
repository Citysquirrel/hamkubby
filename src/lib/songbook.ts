import type { HamkubbySongHistoryModel, RawSongData, Song, SortType } from "../config/types";
import { koreanDate } from "./date";
import { toQueueTrack } from "./player";
import { normalizeKeyword } from "./search";

export const registeredKind = "쿠비 등록곡";
export const addedKind = "추가곡";

function parseSynonyms(raw: string): string[] {
	try {
		const value: unknown = JSON.parse(raw);
		return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
	} catch {
		return [];
	}
}

export function parseSongbookData(rawData: RawSongData[]): Song[] {
	return rawData.filter((song) => song.isActive).map(({ synonyms, isActive: _isActive, ...song }) => ({
		...song,
		synonyms: parseSynonyms(synonyms),
		actionStatus: "ACTIVE",
		searchTitle: normalizeKeyword(song.title),
		searchArtist: normalizeKeyword(song.artist),
	}));
}

export function findSelectedSong(data: Song[], selection: Song | null): Song | null {
	if (!selection) return null;
	return (
		data.find((song) => {
			if (selection.syncId) return song.syncId === selection.syncId;
			if (selection.id != null) return song.id === selection.id;
			return song.title === selection.title && song.artist === selection.artist && song.genre === selection.genre;
		}) ?? null
	);
}

export const songKey = (song: Song) => song.syncId ?? song.id ?? JSON.stringify([song.title, song.artist, song.genre]);

// 난이도(신청 가격 구분)는 쿠비 등록곡에만 있다.
export const songKind = (song: Song) => (song.isOfficial ? song.cheese || registeredKind : addedKind);

export type CoverRecords = Map<string, HamkubbySongHistoryModel>;

export interface SongFilters {
	kind?: string[];
	genre?: string[];
	official?: string[];
	cheese?: string[];
	history?: string[];
	covers?: CoverRecords;
}

export function filterAndSortSongs(data: Song[], filters: SongFilters, sort: SortType, isSearching = false, seed = 0): Song[] {
	const filtered = data.filter((song) => {
		const matches = (values: string[] | undefined, value: string) => !values?.length || values.includes(value);
		const matchesKind = matches(filters.kind, songKind(song)) || (!!song.isOfficial && !!filters.kind?.includes(registeredKind));
		return matchesKind
			&& matches(filters.genre, song.genre)
			&& matches(filters.official, String(song.isOfficial))
			&& (!song.isOfficial || matches(filters.cheese, song.cheese))
			&& matches(filters.history, song.song_histories?.length ? "yes" : "no")
			&& (!filters.covers || filters.covers.has(songKey(song)));
	});
	if (isSearching || sort === "default") return filtered;
	if (sort === "recent") return filtered.sort((a, b) => lastSungAt(b).localeCompare(lastSungAt(a)));
	if (sort === "count") return filtered.sort((a, b) => (b.song_histories?.length ?? 0) - (a.song_histories?.length ?? 0));
	if (sort === "shuffle") return filtered.sort((a, b) => seededRandom(seed, songKey(a)) - seededRandom(seed, songKey(b)));
	const field = sort.startsWith("artist") ? "artist" : "title";
	const direction = sort.endsWith("desc") ? -1 : 1;
	return filtered.sort((a, b) => a[field].localeCompare(b[field], "ko") * direction);
}

export const starredPriority = 7;
export const songSheetUrl = "https://docs.google.com/spreadsheets/d/1KcU5pDIiE6rsiTzbSj5-OEF2pzEKbBkPSgjNT2pq2KE";
export const coverPattern = /cover|커버/i;

// 정식 커버 영상은 별표 기록의 메모에 Cover·커버라고 적혀 있다.
export const findCover = (song: Song) =>
	song.song_histories?.find(({ priority, memo }) => priority === starredPriority && coverPattern.test(memo ?? ""));

// 곡별 커버 영상 기록. 메모에 표시가 없어도 본채널 정식 커버 영상에 연결된 기록이면 넣는다.
export function findCovers(data: Song[], coverVideoIds: ReadonlySet<string>): CoverRecords {
	const covers: CoverRecords = new Map();
	for (const song of data) {
		const history = findCover(song) ?? song.song_histories?.find(({ youtubeVideoId }) => coverVideoIds.has(youtubeVideoId));
		if (history) covers.set(songKey(song), history);
	}
	return covers;
}

// 커버곡만 모아 볼 때는 줄마다 반복되는 Cover 표시를 뺀다.
export const coverNote = (memo?: string | null) => memo?.replace(/^\s*(cover|커버)\s*,?\s*/i, "") ?? "";

export const isCoverKeyword = (keyword: string) => /^(공식)?(커버(곡|영상)?|cover)$/.test(keyword);

const noteMatches = (song: Song, keyword: string) => normalizeKeyword(song.notes ?? "").includes(keyword);

// 검색어로 찾은 별표 영상 기록. 쿠비 메모가 맞으면 그 메모를 보여주므로 찾지 않는다.
// 다른 기록의 메모는 방송 제목이라 검색에 넣지 않는다.
export const findStarredMemo = (song: Song, keyword: string) =>
	keyword.length < 2 || noteMatches(song, keyword)
		? undefined
		: song.song_histories?.find(
				({ priority, memo }) => priority === starredPriority && normalizeKeyword(memo ?? "").includes(keyword),
			);

// 제목·가수가 그대로 들어맞는 곡, 메모가 맞거나 찾는 커버곡, 비슷한 곡 순으로 합친다.
export function mergeNoteMatches(matched: Song[], data: Song[], keyword: string, covers: CoverRecords): Song[] {
	if (keyword.length < 2) return matched;
	const byCover = isCoverKeyword(keyword);
	const noted = data.filter(
		(song) => noteMatches(song, keyword) || findStarredMemo(song, keyword) || (byCover && covers.has(songKey(song))),
	);
	if (!noted.length) return matched;
	const direct = matched.filter((song) => song.searchTitle?.includes(keyword) || song.searchArtist?.includes(keyword));
	const merged = new Map<string, Song>();
	for (const song of [...direct, ...noted, ...matched]) {
		if (!merged.has(songKey(song))) merged.set(songKey(song), song);
	}
	return [...merged.values()];
}

export function lastSungAt(song: Song): string {
	return (song.song_histories ?? []).reduce((latest, { sungAt }) => (sungAt > latest ? sungAt : latest), "");
}

export function formatSungDate(sungAt: string, withDay = false): string {
	const day = sungAt.slice(0, 10);
	const today = koreanDate(Date.now());
	const days = Math.round((Date.parse(today) - Date.parse(day)) / 86400000);
	if (days <= 0) return "오늘";
	if (days === 1) return "어제";
	if (days <= 30) return `${days}일 전`;
	const [year, month, date] = day.split("-").map(Number);
	if (year === Number(today.slice(0, 4))) return `${month}. ${date}.`;
	return withDay ? `${year}. ${month}. ${date}.` : `${year}. ${month}.`;
}

export interface SongRecord {
	song: Song;
	history: HamkubbySongHistoryModel;
}

export interface Broadcast {
	key: string;
	videoId: string;
	sungAt: string;
	title: string;
	records: SongRecord[];
}

// 가창 기록을 방송(영상)별로 묶는다. 영상이 아직 없는 기록은 날짜로 묶는다.
export function groupBroadcasts(data: Song[]): Broadcast[] {
	const broadcasts = new Map<string, Broadcast>();
	for (const song of data) {
		for (const history of song.song_histories ?? []) {
			const key = history.youtubeVideoId || history.sungAt;
			const broadcast = broadcasts.get(key) ?? { key, videoId: history.youtubeVideoId, sungAt: "", title: "", records: [] };
			if (history.sungAt > broadcast.sungAt) broadcast.sungAt = history.sungAt;
			broadcast.title ||= history.memo?.split(" / ")[0].trim() ?? "";
			broadcast.records.push({ song, history });
			broadcasts.set(key, broadcast);
		}
	}
	for (const { records } of broadcasts.values()) records.sort((a, b) => (a.history.start ?? 0) - (b.history.start ?? 0));
	return [...broadcasts.values()].sort((a, b) => b.sungAt.localeCompare(a.sungAt));
}

const halfLifeDays = 180;
const featuredMinScore = 2;

export interface FeaturedSong extends SongRecord {
	starred: boolean;
	memo?: string; // 줄에 보여줄 메모. 없으면 영상 기록의 메모를 쓴다.
}

// 별표 영상과 요즘 자주 부른 곡을 섞는다. 별표 한 곡은 항상 맨 앞에 넣고, 나머지는 확률을 조금씩 달리해 뽑는다.
export function pickFeaturedSongs(data: Song[], size: number, seed: number, now = Date.now()): FeaturedSong[] {
	const candidates = data.flatMap((song) => {
		const playable = (song.song_histories ?? [])
			.filter((history) => toQueueTrack(song, history))
			.sort((a, b) => b.sungAt.localeCompare(a.sungAt));
		// 방금 부른 기록은 1, 6개월 전은 0.5, 1년 전은 0.25로 쳐서 더한다.
		const score = playable.reduce(
			(sum, { sungAt }) => sum + 0.5 ** (Math.max(0, now - Date.parse(sungAt)) / 86400000 / halfLifeDays),
			0,
		);
		const starred = playable.find((history) => history.priority === starredPriority);
		if (!starred && score < featuredMinScore) return [];
		const weight = 1 + (starred ? 0.4 : 0) + Math.min(score, 10) * 0.05;
		const item: FeaturedSong = { song, history: starred ?? playable[0], starred: !!starred };
		return [{ item, order: seededRandom(seed, songKey(song)) ** (1 / weight) }];
	});
	const picked = candidates.sort((a, b) => b.order - a.order).map(({ item }) => item);
	const first = picked.find((item) => item.starred);
	return (first ? [first, ...picked.filter((item) => item !== first)] : picked).slice(0, size);
}

export const createSeed = () => Math.floor(Math.random() * 2 ** 32);

export const featuredSize = 5;
// 접속하는 동안 다른 탭에 다녀와도, 플레이어에서 담을 때도 같은 추천을 쓴다.
let featuredSeed = createSeed();
export const getFeaturedSeed = () => featuredSeed;
export const renewFeaturedSeed = () => (featuredSeed = createSeed());

// 같은 seed와 key에는 늘 같은 값(0~1)을 줘서, 목록을 다시 불러와도 섞인 순서가 유지된다.
function seededRandom(seed: number, key: string): number {
	let hash = seed ^ 2166136261;
	for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
	hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
	hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
	return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
