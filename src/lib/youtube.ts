import { queryOptions } from "@tanstack/react-query";
import { HAMKUBBY_API_BASE_URL } from "../config/base-url";
import type { Song } from "../config/types";
import { koreanDate } from "./date";
import { formatPlaybackTime, toQueueTrack } from "./player";
import { createYoutubeSearch, normalizeKeyword } from "./search";
import { coverPattern, findCover, isCoverKeyword } from "./songbook";

export interface YoutubeVideo {
	id: string;
	// listella·external: 노래책 기록이 가리키는 다른 채널 영상. other: 서버 정보가 아직 없는 그 영상
	channel: "main" | "replay" | "listella" | "external" | "other";
	title: string;
	thumbnailUrl: string;
	publishedAt: string;
	duration: string;
	categories: string[];
	viewCount?: string | null;
}

export interface YoutubeFilters {
	q: string;
	channel: "" | "main" | "replay" | "cover";
	// category: string; // 카테고리 제공 시 복원
	broadcastFrom: string;
	broadcastTo: string;
}

interface YoutubeVideoList {
	items: YoutubeVideo[];
	total: number;
}

export type YoutubeSort = "newest" | "oldest" | "popular";
export const youtubeSorts: { value: YoutubeSort; label: string }[] = [
	{ value: "newest", label: "최신순" },
	{ value: "popular", label: "인기순" },
	{ value: "oldest", label: "오래된순" },
];

async function requestYoutube(path: string, signal: AbortSignal): Promise<unknown> {
	const controller = new AbortController();
	const cancel = () => controller.abort();
	signal.addEventListener("abort", cancel, { once: true });
	if (signal.aborted) cancel();
	const timeout = setTimeout(cancel, 20000);
	try {
		const response = await fetch(`${HAMKUBBY_API_BASE_URL}/api/v1/youtube/${path}`, { signal: controller.signal });
		if (!response.ok) throw new Error("영상을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
		return await response.json();
	} finally {
		clearTimeout(timeout);
		signal.removeEventListener("abort", cancel);
	}
}

function isYoutubeVideoList(result: YoutubeVideoList | null, channels: YoutubeVideo["channel"][]): result is YoutubeVideoList {
	return (
		!!result &&
		Array.isArray(result.items) &&
		Number.isInteger(result.total) &&
		result.total >= 0 &&
		result.items.length === result.total &&
		result.items.every(
			(video) =>
				video &&
				/^[\w-]{11}$/.test(video.id) &&
				channels.includes(video.channel) &&
				typeof video.title === "string" &&
				typeof video.thumbnailUrl === "string" &&
				typeof video.duration === "string" &&
				typeof video.publishedAt === "string" &&
				Number.isFinite(Date.parse(video.publishedAt)) &&
				Array.isArray(video.categories) &&
				video.categories.every((category) => typeof category === "string") &&
				(video.viewCount == null || (typeof video.viewCount === "string" && /^\d{1,20}$/.test(video.viewCount))),
		)
	);
}

export async function getAllYoutubeVideos(signal: AbortSignal): Promise<YoutubeVideo[]> {
	const result = (await requestYoutube("videos", signal)) as YoutubeVideoList | null;
	if (!isYoutubeVideoList(result, ["main", "replay"])) {
		throw new Error("전체 영상 목록을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
	}
	if (new Set(result.items.map((video) => video.id)).size !== result.total) {
		throw new Error("영상 목록이 갱신됐어요. 다시 불러와 주세요.");
	}
	return result.items.sort((a, b) => compareYoutubeVideos(a, b, "newest"));
}

export const youtubeVideosQueryOptions = queryOptions({
	queryKey: ["youtube-videos", "all"],
	queryFn: ({ signal }) => getAllYoutubeVideos(signal),
	staleTime: 60000,
	retry: 1,
});

// 노래책 기록이 가리키는 다른 채널 영상. 실패하면 노래책 기록만으로 카드를 만든다.
export const linkedYoutubeVideosQueryOptions = queryOptions({
	queryKey: ["youtube-videos", "linked"],
	queryFn: async ({ signal }) => {
		const result = (await requestYoutube("linked-videos", signal)) as YoutubeVideoList | null;
		if (!isYoutubeVideoList(result, ["listella", "external"])) throw new Error("다른 채널 영상 정보를 확인하지 못했어요.");
		return result.items;
	},
	staleTime: 300000,
	retry: false,
});

const weekdays = "일월화수목금토";
const compactCount = new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 });

// 다시보기는 제목 앞 [YY.MM.DD]를 떼고 방송일을, 나머지는 공개일을 쓴다. 올해가 아니면 연도를 붙인다.
export function youtubeCardInfo(video: YoutubeVideo, now = Date.now()) {
	const broadcast = youtubeBroadcastDate(video.title);
	const date = broadcast ?? koreanDate(Date.parse(video.publishedAt));
	const [year, month, day] = date.split("-").map(Number);
	const yearLabel = String(year) === koreanDate(now).slice(0, 4) ? "" : `${year}. `;
	const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
	return {
		title: broadcast ? video.title.trimStart().replace(/^\[[\d.]+\]\s*/, "") || video.title : video.title,
		date,
		dateLabel: broadcast ? `${yearLabel}${month}. ${day}. (${weekday}) 방송` : `${yearLabel}${month}. ${day}. 공개`,
		views: video.viewCount == null ? null : `조회수 ${compactCount.format(Number(video.viewCount))}회`,
	};
}

export function youtubeBroadcastDate(title: string): string | null {
	const match = /^\[(\d{2})\.(\d{2})\.(\d{2})\]/.exec(title.trimStart());
	if (!match) return null;
	const year = 2000 + Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(Date.UTC(year, month - 1, day));
	if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
	return `${year}-${match[2]}-${match[3]}`;
}

export function youtubeVideoDate(video: YoutubeVideo): string {
	return youtubeBroadcastDate(video.title) ?? koreanDate(Date.parse(video.publishedAt));
}

function compareYoutubeVideos(a: YoutubeVideo, b: YoutubeVideo, sort: YoutubeSort): number {
	if (sort === "popular") {
		if (a.viewCount == null && b.viewCount != null) return 1;
		if (a.viewCount != null && b.viewCount == null) return -1;
		if (a.viewCount != null && b.viewCount != null) {
			const left = BigInt(a.viewCount);
			const right = BigInt(b.viewCount);
			if (left !== right) return left > right ? -1 : 1;
		}
	}
	const dateOrder = Date.parse(a.publishedAt) - Date.parse(b.publishedAt);
	return (sort === "oldest" ? dateOrder : -dateOrder) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function filterAndSortYoutubeVideos(
	videos: YoutubeVideo[],
	filters: YoutubeFilters,
	sort: YoutubeSort,
	search?: ReturnType<typeof createYoutubeSearch>,
): YoutubeVideo[] {
	const coverOnly = filters.channel === "cover";
	const typed = normalizeKeyword(filters.q);
	const byCover = isCoverKeyword(typed);
	if (coverOnly && byCover) return filterAndSortYoutubeVideos(videos, { ...filters, q: "" }, sort);
	// 영상 제목에는 커버가 COVER로 적혀 있다.
	const keyword = byCover ? "cover" : typed;
	const candidates = keyword
		? (search ?? createYoutubeSearch(videos)).search(keyword).map(({ item }) => item.video)
		: filters.q.trim()
			? []
			: videos;
	return candidates
		.filter((video) => {
			if (filters.channel && !coverOnly && video.channel !== filters.channel) return false;
			// if (filters.category && !video.categories.includes(filters.category)) return false;
			if (filters.broadcastFrom || filters.broadcastTo) {
				const broadcast = youtubeVideoDate(video);
				if (
					(filters.broadcastFrom && broadcast < filters.broadcastFrom) ||
					(filters.broadcastTo && broadcast > filters.broadcastTo)
				)
					return false;
			}
			return true;
		})
		.sort((a, b) => compareYoutubeVideos(a, b, sort));
}

const isCoverVideo = (video: YoutubeVideo) => video.channel === "main" && coverPattern.test(video.title);

// 노래책에서 커버곡을 가려내는 본채널 정식 커버 영상
export const fullCoverVideoIds = (videos: YoutubeVideo[]) =>
	new Set(videos.filter((video) => isCoverVideo(video) && !isShortCover(video)).map((video) => video.id));

// 본채널 커버 영상에, 다른 채널에 올라가 영상 목록에 없는 노래책의 커버 기록을 더한다.
// linked(다른 채널 영상 정보)가 있으면 그 제목·길이·조회수를 쓰고, 없으면 노래책 기록으로 카드를 만든다.
export function collectCoverVideos(videos: YoutubeVideo[], songs: Song[], linked: YoutubeVideo[] = []): YoutubeVideo[] {
	const listed = new Map([...videos, ...linked].map((video) => [video.id, video]));
	const covers = new Map(videos.filter(isCoverVideo).map((video) => [video.id, video]));
	const songsByVideo = new Map<string, { songs: Song[]; sungAt: string }>();
	for (const song of songs) {
		const history = findCover(song);
		if (!history || !toQueueTrack(song, history)) continue;
		const video = listed.get(history.youtubeVideoId);
		if (video) {
			covers.set(video.id, video);
			continue;
		}
		const entry = songsByVideo.get(history.youtubeVideoId) ?? { songs: [], sungAt: history.sungAt };
		entry.songs.push(song);
		songsByVideo.set(history.youtubeVideoId, entry);
	}
	for (const [id, entry] of songsByVideo) {
		const artists = new Set(entry.songs.map((song) => song.artist.trim()));
		covers.set(id, {
			id,
			channel: "other",
			title: `${entry.songs.map((song) => song.title).join(" / ")} - ${[...artists].join(", ")}`,
			thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
			publishedAt: entry.sungAt,
			duration: "",
			categories: [],
		});
	}
	return [...covers.values()];
}

// 정식 커버와 1분 안팎의 짧은 커버를 나눈다. 길이를 모르는 영상은 정식 커버로 본다.
export const isShortCover = (video: YoutubeVideo) => (youtubeDurationSeconds(video.duration) ?? Infinity) < 120;

export function youtubeDateRange(days: number, now = Date.now()): { from: string; to: string } {
	return { from: koreanDate(now - (days - 1) * 86400000), to: koreanDate(now) };
}

const recentVideoMs = 7 * 86400000;
export function isRecentYoutubeVideo(video: YoutubeVideo, now = Date.now()): boolean {
	const published = Date.parse(video.publishedAt);
	return video.channel === "main" && published <= now && published >= now - recentVideoMs;
}

// 하이프는 공개 후 7일 이내의 긴 영상만 받을 수 있다. API에 쇼츠 여부가 없어 길이와 태그로 추정한다.
export function getYoutubeHypeDeadline(video: YoutubeVideo, now = Date.now()): Date | null {
	const seconds = youtubeDurationSeconds(video.duration);
	const short = (seconds != null && seconds <= 60) || /#shorts?\b/i.test(video.title);
	return !short && isRecentYoutubeVideo(video, now) ? new Date(Date.parse(video.publishedAt) + recentVideoMs) : null;
}

// 가장 큰 단위 하나만 표시한다. 예: 5일, 23시간, 59분, 59초
export function formatRemainingTime(remainingMs: number): string {
	const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
	if (seconds >= 86400) return `${Math.floor(seconds / 86400)}일`;
	if (seconds >= 3600) return `${Math.floor(seconds / 3600)}시간`;
	if (seconds >= 60) return `${Math.floor(seconds / 60)}분`;
	return `${seconds}초`;
}

export function getRecentYoutubeUploadLabel(video: YoutubeVideo, now = Date.now()): string | null {
	if (!isRecentYoutubeVideo(video, now)) return null;
	const days = Math.round(
		(Date.parse(koreanDate(now)) - Date.parse(koreanDate(Date.parse(video.publishedAt)))) / 86400000,
	);
	return days === 0 ? "오늘" : `${days}일 전`;
}

// 일요일부터 토요일까지, 한국 시간 요일별 안내
const hypeMessages = [
	"모바일에 남은 하이프가 있다면, 초기화 전에 응원해 주세요.",
	"새로운 한 주, 햄쿠비의 새로운 영상을 응원해주세요!",
	"이번 주 하이프, 햄쿠비에게 보내주세요!",
	"벌써 수요일! 하이프로 햄쿠비를 응원해주세요!",
	"아직 하이프를 안 썼다면, 햄쿠비를 응원해주세요!",
	"주말이 오기 전에, 하이프로 햄쿠비를 응원해주세요!",
	"내일이 지나면 초기화돼요. 남은 하이프로 응원해주세요!",
];

export function getYoutubeHypeReset(now: number) {
	const koreaOffset = 9 * 3600000;
	const current = new Date(now + koreaOffset);
	const resetDate = new Date(current);
	// 한국의 주간 초기화 시각(월요일 00:00 KST)을 기기 시간대와 무관하게 계산한다.
	resetDate.setUTCDate(current.getUTCDate() + ((8 - current.getUTCDay()) % 7 || 7));
	resetDate.setUTCHours(0, 0, 0, 0);
	const resetAt = new Date(resetDate.getTime() - koreaOffset);
	const remainingMs = resetAt.getTime() - now;
	const message =
		remainingMs <= 3600000
			? "곧 초기화돼요. 남은 하이프 횟수를 확인해 보세요."
			: hypeMessages[current.getUTCDay()];
	return {
		resetAt,
		remaining: formatRemainingTime(remainingMs),
		message,
		upcoming: remainingMs <= 2 * 86400000,
		soon: remainingMs <= 86400000,
	};
}

function youtubeDurationSeconds(duration: string): number | null {
	const match = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(duration);
	return match
		? Number(match[1] || 0) * 86400 + Number(match[2] || 0) * 3600 + Number(match[3] || 0) * 60 + Number(match[4] || 0)
		: null;
}

export function formatYoutubeDuration(duration: string): string {
	const seconds = youtubeDurationSeconds(duration);
	return seconds == null ? "" : formatPlaybackTime(seconds);
}
