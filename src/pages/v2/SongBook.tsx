import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, List, RotateCcw, Search, X } from "lucide-react";
import type { Song, SortType } from "../../config/types";
import { createSongSearch, normalizeKeyword } from "../../lib/search";
import {
	addedKind,
	coverNote,
	createSeed,
	filterAndSortSongs,
	findCovers,
	findStarredMemo,
	formatSungDate,
	groupBroadcasts,
	isCoverKeyword,
	mergeNoteMatches,
	pickFeaturedSongs,
	registeredKind,
	songKey,
	starredPriority,
} from "../../lib/songbook";
import { fullCoverVideoIds, youtubeVideosQueryOptions } from "../../lib/youtube";
import { isBoolean, readStoredValue, writeStoredValue } from "../../lib/storage";
import useSongDataStore from "../../store/useSongDataStore";
import { toaster } from "../../components/ui/toaster";
import { FeaturedFlower } from "./Ornament";
import { Pagination } from "./Pagination";
import { RecentSongs } from "./RecentSongs";
import { SongRow } from "./SongRow";
import { SongListLoading } from "./LoadingState";
import "./song-list.css";

const genreOptions = [
	{ value: "", label: "장르 전체" },
	{ value: "K-POP", label: "K-POP" },
	{ value: "J-POP", label: "J-POP" },
	{ value: "POP", label: "POP" },
];
const historyOptions = [
	{ value: "", label: "영상 전체" },
	{ value: "yes", label: "영상 있음" },
	{ value: "no", label: "영상 없음" },
];
const cheeses = ["일반곡", "잘몰라", "피토곡", "우엑곡"];
const sorts: { value: SortType; label: string }[] = [
	{ value: "title-asc", label: "제목순" },
	{ value: "title-desc", label: "제목 역순" },
	{ value: "artist-asc", label: "가수순" },
	{ value: "artist-desc", label: "가수 역순" },
	{ value: "recent", label: "최근 부른 순" },
	{ value: "count", label: "많이 부른 순" },
	{ value: "shuffle", label: "섞어 보기" },
];
const defaultSort: SortType = "title-asc";
const featuredSize = 5;
const previewSize = 5;
const narrowScreen = "(max-width: 680px)";
// 접속하는 동안 다른 탭에 다녀와도 같은 추천을 보여준다.
let featuredSeed = createSeed();

const toggleValue = (values: string[], value: string) =>
	values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

export default function SongBookV2() {
	const data = useSongDataStore((state) => state.data);
	const isLoading = useSongDataStore((state) => state.isSongDataLoading);
	const hasLoaded = useSongDataStore((state) => state.hasLoaded);
	const error = useSongDataStore((state) => state.error);
	const { retrySongbook } = useOutletContext<{ retrySongbook: () => void }>();
	const initialLoading = !hasLoaded && isLoading;
	const [view, setView] = useState<"list" | "recent">("list");
	const [query, setQuery] = useState("");
	const [debouncedQuery, setDebouncedQuery] = useState("");
	const [kinds, setKinds] = useState<string[]>([]);
	const [genre, setGenre] = useState("");
	const [history, setHistory] = useState("");
	const [cover, setCover] = useState(false);
	const [sort, setSort] = useState<SortType>(defaultSort);
	const [shuffleSeed, setShuffleSeed] = useState(createSeed);
	const [pickSeed, setPickSeed] = useState(featuredSeed);
	const [browseAll, setBrowseAll] = useState(false);
	const [openRow, setOpenRow] = useState<string | null>(null);
	const [copied, setCopied] = useState<string | null>(null);
	const [copyFailed, setCopyFailed] = useState<string | null>(null);
	const [knotSwing, setKnotSwing] = useState(0);
	const [flowerTurns, setFlowerTurns] = useState(0);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(20);
	const [summaryView, setSummaryView] = useState(() => readStoredValue("songbook-v2-summary-view", false, isBoolean));
	const searchRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLElement>(null);
	const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	const search = useMemo(() => createSongSearch(data), [data]);
	const registeredCount = useMemo(() => data.filter((song) => song.isOfficial).length, [data]);
	const { data: videos } = useQuery(youtubeVideosQueryOptions);
	const covers = useMemo(() => findCovers(data, fullCoverVideoIds(videos ?? [])), [data, videos]);
	const broadcasts = useMemo(() => groupBroadcasts(data), [data]);
	const featured = useMemo(() => pickFeaturedSongs(data, featuredSize, pickSeed), [data, pickSeed]);
	const keyword = normalizeKeyword(debouncedQuery);
	const filteredSongs = useMemo(() => {
		const songs = keyword
			? mergeNoteMatches(
					search.search(keyword).map((result) => result.item),
					data,
					keyword,
					covers,
				)
			: data;
		return filterAndSortSongs(
			songs,
			{ kind: kinds, genre: genre ? [genre] : [], history: history ? [history] : [], covers: cover ? covers : undefined },
			sort,
			Boolean(keyword),
			shuffleSeed,
		);
	}, [data, search, keyword, kinds, genre, history, cover, covers, sort, shuffleSeed]);

	const hasFilter = kinds.length > 0 || !!genre || !!history || cover;
	const findingCover = cover || isCoverKeyword(keyword);
	const isFiltered = !!debouncedQuery.trim() || hasFilter;
	const isDefault = !isFiltered && sort === defaultSort;
	// 처음에는 첫 화면에 들어오는 만큼만 보여주고, 찾기 시작하면 목록을 편다.
	const preview = isDefault && !browseAll;
	const pageCount = Math.max(1, Math.ceil(filteredSongs.length / pageSize));
	const currentPage = Math.min(page, pageCount);
	const showFeatured = isDefault && currentPage === 1 && featured.length > 0;
	const pageSongs = preview
		? filteredSongs
				.filter((song) => !featured.some((item) => item.song === song))
				.slice(0, featured.length ? previewSize : previewSize * 2)
		: filteredSongs.slice((currentPage - 1) * pageSize, currentPage * pageSize);
	useEffect(() => setPage(1), [debouncedQuery, kinds, genre, history, cover, sort, pageSize]);

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedQuery(query), 225);
		return () => clearTimeout(timer);
	}, [query]);

	useEffect(() => () => clearTimeout(copyTimer.current), []);

	useEffect(() => {
		const handleKey = (event: KeyboardEvent) => {
			const active = document.activeElement as HTMLElement | null;
			if (document.querySelector("dialog[open]")) return;
			if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
			if (active?.closest("input, textarea, select") || active?.isContentEditable) return;
			const clearing = event.key === "Escape";
			if (!clearing && (event.key === " " || event.key.length !== 1)) return;
			if (!clearing) event.preventDefault();
			// 좁은 폭에서 최근 부른 노래를 보는 중이면 검색창이 숨어 있으므로 먼저 노래책으로 바꾼다.
			flushSync(() => {
				setView("list");
				if (clearing) clearQuery();
			});
			searchRef.current?.focus();
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, []);

	const clearQuery = () => {
		setQuery("");
		setDebouncedQuery("");
	};
	const resetFilters = () => {
		setKinds([]);
		setGenre("");
		setHistory("");
		setCover(false);
	};
	const toggleCover = () => {
		setCover(!cover);
		// 커버곡에는 늘 영상이 있으므로 영상 필터와 같이 고르지 않는다.
		setHistory("");
	};
	const toggleKind = (kind: string) => {
		const next = toggleValue(kinds, kind);
		// 쿠비 등록곡 전체와 난이도 하나하나는 같이 고르지 않는다.
		if (kind === registeredKind) setKinds(next.filter((item) => !cheeses.includes(item)));
		else if (cheeses.includes(kind)) setKinds(next.filter((item) => item !== registeredKind));
		else setKinds(next);
	};
	const changeQuery = (value: string) => {
		setQuery(value);
		if (!query && value && window.matchMedia(narrowScreen).matches) {
			requestAnimationFrame(() => listRef.current?.scrollIntoView({ block: "start" }));
		}
	};
	const changeSort = (value: SortType) => {
		if (value === "shuffle") setShuffleSeed(createSeed());
		setSort(value);
	};
	const changePage = (nextPage: number) => {
		setPage(nextPage);
		setOpenRow(null);
		listRef.current?.scrollIntoView({ block: "start" });
	};
	const reshuffleFeatured = () => {
		featuredSeed = createSeed();
		setPickSeed(featuredSeed);
		setFlowerTurns((value) => value + 1);
	};
	const toggleRow = (row: string) => {
		setOpenRow(openRow === row ? null : row);
		setCopyFailed(null);
	};
	const toggleSummaryView = () => {
		const next = !summaryView;
		setSummaryView(next);
		writeStoredValue("songbook-v2-summary-view", next);
	};
	const showSong = (song: Song) => {
		flushSync(() => {
			setView("list");
			resetFilters();
			setQuery(song.title);
			setDebouncedQuery(song.title);
			setOpenRow(`list:${songKey(song)}`);
			setCopyFailed(null);
		});
		const list = listRef.current;
		if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView({ block: "start" });
		list?.querySelector<HTMLElement>('[data-open="true"] .kub-song-main')?.focus({ preventScroll: true });
	};
	const copySong = async (song: Song, row: string) => {
		try {
			await navigator.clipboard.writeText(`${song.title} - ${song.artist}`);
			setCopied(row);
			setCopyFailed(null);
			if (openRow === row) setKnotSwing((value) => value + 1);
			toaster.create({
				type: "success",
				description: `${song.title} - ${song.artist} 복사 완료!`,
				duration: 2400,
			});
			clearTimeout(copyTimer.current);
			copyTimer.current = setTimeout(() => setCopied(null), 2400);
		} catch {
			setOpenRow(row);
			setCopyFailed(row);
			toaster.create({ type: "info", description: "복사할 문구를 선택했어요. 직접 복사해 주세요." });
		}
	};
	const rowProps = (song: Song, section: "featured" | "list") => {
		const row = `${section}:${songKey(song)}`;
		return {
			song,
			open: openRow === row,
			copied: copied === row,
			copyFailed: copyFailed === row,
			knotSwing,
			showCount: sort === "count",
			onToggle: () => toggleRow(row),
			onCopy: () => void copySong(song, row),
		};
	};
	const chip = (label: string, pressed: boolean, onClick: () => void, count?: number, className = "") => (
		<button
			key={label}
			type="button"
			className={`kub-song-chip ${className}`}
			aria-pressed={pressed}
			onClick={onClick}
		>
			{label}
			{count !== undefined && hasLoaded && <small>{count.toLocaleString()}</small>}
		</button>
	);
	const filterSelect = (
		name: string,
		label: string,
		value: string,
		options: { value: string; label: string }[],
		onChange: (value: string) => void,
	) => (
		<span className="kub-select">
			<select
				className="kub-song-select"
				name={name}
				aria-label={label}
				data-active={!!value}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			>
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
			<ChevronDown aria-hidden="true" />
		</span>
	);

	return (
		<>
			<link rel="canonical" href="https://hamkubby.pages.dev/" />
			<div className="kub-songbook" data-view={view}>
				<div className="kub-view-switch" role="group" aria-label="보기 전환">
					<button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
						노래책
					</button>
					<button type="button" aria-pressed={view === "recent"} onClick={() => setView("recent")}>
						최근 부른 노래
						{broadcasts.length > 0 && <small>{formatSungDate(broadcasts[0].sungAt)}</small>}
					</button>
				</div>
				<section
					className="kub-song-section"
					data-summary={summaryView}
					ref={listRef}
					tabIndex={-1}
					aria-label="노래 목록"
					aria-busy={isLoading}
				>
					<div className="kub-tools">
						<label className="kub-search">
							<Search aria-hidden="true" />
							<input
								ref={searchRef}
								type="search"
								name="kub-song-search"
								aria-label="곡 제목, 가수, 메모 검색"
								aria-describedby="kub-search-hint"
								placeholder="노래, 가수, 메모"
								autoComplete="off"
								value={query}
								onChange={(event) => changeQuery(event.target.value)}
								onKeyDown={(event) => {
									if (event.key === "Escape" && !event.nativeEvent.isComposing) clearQuery();
								}}
							/>
							<span id="kub-search-hint" className="kub-search-hint">
								키 입력으로 포커스
							</span>
							{isFiltered && <output className="kub-song-total">{filteredSongs.length.toLocaleString()}곡</output>}
							{query.length > 0 && (
								<button
									type="button"
									className="kub-search-clear"
									aria-label="검색어 지우기"
									aria-keyshortcuts="Escape"
									onClick={() => {
										clearQuery();
										searchRef.current?.focus();
									}}
								>
									<span className="kub-keyboard-hint">ESC</span>
									<X aria-hidden="true" />
								</button>
							)}
						</label>
						<span className="kub-select">
							<select
								className="kub-song-sort"
								name="kub-song-sort"
								aria-label="곡 정렬"
								value={sort}
								onChange={(event) => changeSort(event.target.value as SortType)}
							>
								{sorts.map(({ value, label }) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</select>
							<ChevronDown aria-hidden="true" />
						</span>
						<button
							type="button"
							className="kub-summary-toggle kub-tip"
							aria-label="간단히 보기"
							aria-pressed={summaryView}
							onClick={toggleSummaryView}
						>
							<List aria-hidden="true" />
						</button>
					</div>
					<div className="kub-song-filters" role="group" aria-label="노래 필터">
						{chip(registeredKind, kinds.includes(registeredKind), () => toggleKind(registeredKind), registeredCount)}
						{cheeses.map((cheese) => chip(cheese, kinds.includes(cheese), () => toggleKind(cheese)))}
						<i aria-hidden="true" />
						{chip(addedKind, kinds.includes(addedKind), () => toggleKind(addedKind), data.length - registeredCount)}
						<i aria-hidden="true" />
						{chip("커버곡", cover, toggleCover, covers.size, "kub-cover-chip")}
						<i aria-hidden="true" />
						{filterSelect("kub-song-genre-filter", "장르 필터", genre, genreOptions, setGenre)}
						{filterSelect("kub-song-video-filter", "영상 필터", history, historyOptions, (value) => {
							setHistory(value);
							setCover(false);
						})}
						{hasFilter && (
							<button
								type="button"
								className="kub-song-chip kub-filter-reset kub-tip"
								aria-label="필터 초기화"
								onClick={resetFilters}
							>
								<RotateCcw aria-hidden="true" />
							</button>
						)}
					</div>
					{error && !initialLoading && (
						<div className="kub-data-feedback" role="status">
							<p>{hasLoaded ? "목록을 갱신하지 못해 마지막으로 불러온 노래를 표시하고 있어요." : error}</p>
							<button className="kub-button" onClick={retrySongbook} disabled={isLoading}>
								{isLoading ? "다시 불러오는 중…" : "다시 불러오기"}
							</button>
						</div>
					)}
					{initialLoading && <SongListLoading />}
					{showFeatured && (
						<section className="kub-featured" aria-labelledby="kub-featured-title">
							<header>
								<h2 id="kub-featured-title">
									<FeaturedFlower nudge={flowerTurns} />
									추천 노래영상
								</h2>
								<button type="button" onClick={reshuffleFeatured}>
									<RotateCcw aria-hidden="true" />
									다시 섞기
								</button>
							</header>
							<ul className="kub-list">
								{featured.map((item) => (
									<SongRow key={songKey(item.song)} featured={item} {...rowProps(item.song, "featured")} />
								))}
							</ul>
						</section>
					)}
					<ul className="kub-list" hidden={!pageSongs.length}>
						{pageSongs.map((song) => {
							const history = findingCover ? covers.get(songKey(song)) : findStarredMemo(song, keyword);
							return (
								<SongRow
									key={songKey(song)}
									query={debouncedQuery}
									featured={
										history && {
											song,
											history,
											// 별표가 없는 기록의 메모는 방송 제목이라 말풍선으로 보여주지 않는다.
											starred: history.priority === starredPriority,
											memo: cover ? coverNote(history.memo) : undefined,
										}
									}
									{...rowProps(song, "list")}
								/>
							);
						})}
					</ul>
					{hasLoaded && !filteredSongs.length && (
						<div className="kub-empty" role="status">
							<p>{isFiltered ? "조건에 맞는 곡이 없어요." : "아직 등록된 노래가 없어요."}</p>
							{isFiltered ? (
								<button
									className="kub-reset"
									onClick={() => {
										clearQuery();
										resetFilters();
									}}
								>
									검색/필터 초기화
								</button>
							) : (
								<p>노래가 등록되면 이곳에서 볼 수 있어요.</p>
							)}
						</div>
					)}
					{preview && pageSongs.length > 0 && (
						<button type="button" className="kub-browse-all" onClick={() => setBrowseAll(true)}>
							{data.length.toLocaleString()}곡 모두 보기
						</button>
					)}
					{!preview && pageSongs.length > 0 && (
						<Pagination
							page={currentPage}
							pageCount={pageCount}
							pageSize={pageSize}
							total={filteredSongs.length}
							onPageChange={changePage}
							onPageSizeChange={setPageSize}
							position="하단"
						/>
					)}
				</section>
				{hasLoaded && <RecentSongs broadcasts={broadcasts} onSelect={showSong} />}
			</div>
		</>
	);
}

