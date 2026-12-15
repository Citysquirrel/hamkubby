import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, GripVertical, ListPlus, Play, Replace, Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { formatDateToYYYYMMDD } from "../lib/date";
import { defaultListName, formatPlaybackTime, toQueueTrack, uniqueListName, type QueueTrack } from "../lib/player";
import { featuredSize, getFeaturedSeed, pickFeaturedSongs } from "../lib/songbook";
import { usePlayerStore } from "../store/usePlayerStore";
import useSongDataStore from "../store/useSongDataStore";
import { FeaturedFlower } from "../pages/v2/Ornament";

interface Drag {
	id: string;
	from: number;
	to: number;
	y: number;
	height: number;
}

function TrackList({
	tracks,
	currentId,
	onPlay,
	onMove,
	onRemove,
}: {
	tracks: QueueTrack[];
	currentId?: string | null;
	onPlay: (id: string) => void;
	onMove: (id: string, offset: number) => void;
	onRemove: (id: string) => void;
}) {
	const [drag, setDrag] = useState<Drag | null>(null);
	const listRef = useRef<HTMLOListElement>(null);

	useEffect(() => {
		// 곡이 넘어가면 재생 중인 줄이 보이게 목록만 움직인다. scrollIntoView는 페이지까지 움직일 수 있어 쓰지 않는다.
		const row = listRef.current?.querySelector<HTMLElement>('[data-current="true"]');
		const scroller = row?.closest(".kub-player-library");
		if (!row || !scroller || getComputedStyle(scroller).overflowY === "visible") return;
		const box = scroller.getBoundingClientRect();
		const top = row.getBoundingClientRect().top - box.top;
		const head = row.offsetHeight;
		if (top < head || top + row.offsetHeight > box.height) scroller.scrollTop += top - head;
	}, [currentId]);

	const startDrag = (event: PointerEvent<HTMLButtonElement>, id: string, from: number) => {
		const handle = event.currentTarget;
		const row = handle.closest("li");
		const scroller = [".kub-player-library", ".kub-player-body"]
			.map((selector) => handle.closest(selector))
			.find((element) => element && element.scrollHeight > element.clientHeight && getComputedStyle(element).overflowY !== "visible");
		if (!row || event.button !== 0 || !event.isPrimary) return;
		event.preventDefault();
		handle.focus({ preventScroll: true });
		handle.setPointerCapture(event.pointerId);
		const height = row.offsetHeight;
		const startY = event.clientY;
		const startScroll = scroller?.scrollTop ?? 0;
		let to = from;
		const move = (pointer: globalThis.PointerEvent) => {
			if (scroller) {
				const box = scroller.getBoundingClientRect();
				if (pointer.clientY < box.top + height) scroller.scrollTop -= 6;
				else if (pointer.clientY > box.bottom - height / 2) scroller.scrollTop += 6;
			}
			const moved = pointer.clientY - startY + (scroller?.scrollTop ?? 0) - startScroll;
			const y = Math.max(-from * height, Math.min(moved, (tracks.length - 1 - from) * height));
			to = from + Math.round(y / height);
			setDrag({ id, from, to, y, height });
		};
		const finish = (commit: boolean) => {
			handle.removeEventListener("pointermove", move);
			handle.removeEventListener("pointerup", drop);
			handle.removeEventListener("lostpointercapture", cancel);
			window.removeEventListener("keydown", escape, true);
			setDrag(null);
			if (commit && to !== from) onMove(id, to - from);
		};
		const drop = () => finish(true);
		const cancel = () => finish(false);
		const escape = (key: globalThis.KeyboardEvent) => {
			if (key.key !== "Escape") return;
			key.preventDefault();
			key.stopPropagation();
			cancel();
		};
		handle.addEventListener("pointermove", move);
		handle.addEventListener("pointerup", drop);
		handle.addEventListener("lostpointercapture", cancel);
		window.addEventListener("keydown", escape, true);
	};
	const moveByKey = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
		const offset = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
		if (!offset) return;
		event.preventDefault();
		const handle = event.currentTarget;
		onMove(id, offset);
		// 줄이 옮겨지면 포커스가 풀리므로 다시 잡아 준다.
		requestAnimationFrame(() => handle.focus());
	};
	const shift = (index: number) => {
		if (!drag) return 0;
		if (index === drag.from) return drag.y;
		if (index > drag.from && index <= drag.to) return -drag.height;
		if (index < drag.from && index >= drag.to) return drag.height;
		return 0;
	};

	return (
		<ol ref={listRef} className="kub-queue-tracks" data-dragging={!!drag}>
			{tracks.map((track, index) => {
				const current = track.id === currentId;
				const date = formatDateToYYYYMMDD(track.sungAt);
				const repeated = tracks.some(
					(item) => item !== track && item.title === track.title && item.artist === track.artist,
				);
				const offset = shift(index);
				return (
					<li
						key={track.id}
						data-current={current}
						data-dragged={drag?.id === track.id}
						style={offset ? ({ transform: `translateY(${offset}px)` } as CSSProperties) : undefined}
					>
						<button
							className="kub-queue-track"
							onClick={() => onPlay(track.id)}
							aria-label={`${track.title} 재생`}
							aria-current={current ? "true" : undefined}
							title={`${track.title} · ${track.artist}\n${date} · 원본 ${formatPlaybackTime(track.start)}${track.end === null ? "부터" : `–${formatPlaybackTime(track.end)}`}`}
						>
							<span className="kub-queue-number">
								{current ? <Play aria-hidden="true" /> : <span>{index + 1}</span>}
								<Play className="kub-queue-play" aria-hidden="true" />
							</span>
							<span className="kub-queue-title">
								<strong>{track.title}</strong>
								<small>{repeated ? `${track.artist} · ${date}` : track.artist}</small>
							</span>
						</button>
						<span className="kub-queue-end">
							<span className="kub-queue-length">
								{track.end === null ? "" : formatPlaybackTime(track.end - track.start)}
							</span>
							<span className="kub-queue-row-actions">
								{tracks.length > 1 && (
									<button
										className="kub-queue-grip"
										aria-label={`${track.title} 순서 바꾸기, 위아래 방향키로 이동`}
										onPointerDown={(event) => startDrag(event, track.id, index)}
										onKeyDown={(event) => moveByKey(event, track.id)}
									>
										<GripVertical aria-hidden="true" />
									</button>
								)}
								<button aria-label={`${track.title} 빼기`} onClick={() => onRemove(track.id)}>
									<X aria-hidden="true" />
								</button>
							</span>
						</span>
					</li>
				);
			})}
		</ol>
	);
}

function EmptyQueue({ listCount, onOpenLists }: { listCount: number; onOpenLists: () => void }) {
	const data = useSongDataStore((state) => state.data);
	const featuredTracks = () =>
		pickFeaturedSongs(data, featuredSize, getFeaturedSeed()).flatMap(
			({ song, history }) => toQueueTrack(song, history) ?? [],
		);
	const count = useMemo(() => Math.min(featuredSize, data.length), [data]);
	return (
		<div className="kub-player-empty">
			<FeaturedFlower nudge={0} />
			<strong>듣고 싶은 노래를 담아보세요</strong>
			<p>곡 옆의 ▶는 바로 재생, +는 대기열에 담기예요.</p>
			<div>
				{count > 0 && (
					<button
						className="kub-player-outline"
						onClick={() => usePlayerStore.getState().addAll(featuredTracks(), "추천 노래영상을 담았어요.")}
					>
						<ListPlus aria-hidden="true" />
						추천 노래영상 담기
					</button>
				)}
				{listCount > 0 && <button onClick={onOpenLists}>저장 목록 {listCount}</button>}
			</div>
		</div>
	);
}

export function PlayerLibrary() {
	const { queue, currentId, lists } = usePlayerStore(
		useShallow((state) => ({ queue: state.queue, currentId: state.currentId, lists: state.lists })),
	);
	const actions = usePlayerStore.getState();
	const [showLists, setShowLists] = useState(false);
	const [listId, setListId] = useState("");
	const [name, setName] = useState("");
	const list = lists.find((item) => item.id === listId);
	// 이름을 비워 두고 저장하면 쓰는 이름. 입력칸에 미리 보여준다.
	const nextName = uniqueListName(defaultListName, lists.map((item) => item.name));
	const minutes = Math.round(queue.reduce((sum, { start, end }) => sum + (end === null ? 0 : end - start), 0) / 60);
	const playList = (id: string, trackId?: string) => {
		actions.useList(id, true);
		if (trackId) actions.select(trackId);
		setListId("");
		setShowLists(false);
	};

	if (showLists && list)
		return (
			<>
				<div className="kub-library-head">
					<button aria-label="저장 목록으로 돌아가기" onClick={() => setListId("")}>
						<ChevronLeft aria-hidden="true" />
					</button>
					<input
						key={list.id}
						name="kub-player-list-rename"
						className="kub-library-name"
						autoComplete="off"
						aria-label="저장 목록 이름"
						defaultValue={list.name}
						maxLength={80}
						onKeyDown={(event) => {
							if (event.nativeEvent.isComposing) return;
							if (event.key === "Escape") event.currentTarget.value = list.name;
							if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
						}}
						onBlur={(event) => {
							const next = event.currentTarget.value.trim();
							// 겹쳐서 번호가 붙은 이름까지 입력칸에 보여준다.
							event.currentTarget.value = next ? actions.renameList(list.id, next) : list.name;
						}}
					/>
					<small>{list.tracks.length}곡</small>
				</div>
				<div className="kub-library-actions">
					<button className="kub-player-outline" disabled={!list.tracks.length} onClick={() => playList(list.id)}>
						<Play aria-hidden="true" />
						재생
					</button>
					<button disabled={!list.tracks.length} onClick={() => actions.useList(list.id, false)}>
						<ListPlus aria-hidden="true" />
						대기열에 담기
					</button>
					<button
						className="kub-tip"
						aria-label="지금 대기열로 바꾸기"
						disabled={!queue.length}
						onClick={() => actions.saveList(list.name, list.id)}
					>
						<Replace aria-hidden="true" />
					</button>
					<button
						className="kub-tip"
						aria-label="목록 삭제"
						onClick={() => {
							actions.deleteList(list.id);
							setListId("");
						}}
					>
						<Trash2 aria-hidden="true" />
					</button>
				</div>
				<TrackList
					tracks={list.tracks}
					onPlay={(id) => playList(list.id, id)}
					onMove={(id, offset) => actions.editList(list.id, id, offset)}
					onRemove={(id) => actions.editList(list.id, id)}
				/>
			</>
		);

	if (showLists)
		return (
			<>
				<div className="kub-library-head">
					<button aria-label="대기열로 돌아가기" onClick={() => setShowLists(false)}>
						<ChevronLeft aria-hidden="true" />
					</button>
					<h3>저장 목록</h3>
				</div>
				{queue.length > 0 && (
					<form
						className="kub-player-save"
						onSubmit={(event) => {
							event.preventDefault();
							if (actions.saveList(name.trim() || nextName)) setName("");
						}}
					>
						<input
							name="kub-player-list-name"
							autoComplete="off"
							aria-label="새 저장 목록 이름"
							placeholder={nextName}
							maxLength={80}
							value={name}
							onChange={(event) => setName(event.target.value)}
						/>
						<button type="submit">
							지금 대기열 저장
						</button>
					</form>
				)}
				<ul className="kub-saved-lists">
					{lists.map((item) => (
						<li key={item.id}>
							<button onClick={() => setListId(item.id)}>
								<strong>{item.name}</strong>
								<small>{item.tracks.length}곡</small>
								<ChevronRight aria-hidden="true" />
							</button>
						</li>
					))}
				</ul>
				<p className="kub-player-storage">
					{lists.length ? "" : "아직 저장한 목록이 없어요. "}목록은 이 브라우저에만 저장돼요.
				</p>
			</>
		);

	if (!queue.length) return <EmptyQueue listCount={lists.length} onOpenLists={() => setShowLists(true)} />;

	return (
		<>
			<div className="kub-library-head">
				<h3>
					대기열{" "}
					<small>
						{queue.length}곡{minutes > 0 && ` · ${minutes}분`}
					</small>
				</h3>
				<button onClick={() => setShowLists(true)}>저장 목록{lists.length > 0 && ` ${lists.length}`}</button>
				<button onClick={actions.clear}>비우기</button>
			</div>
			<TrackList
				tracks={queue}
				currentId={currentId}
				onPlay={actions.select}
				onMove={actions.move}
				onRemove={actions.remove}
			/>
		</>
	);
}
