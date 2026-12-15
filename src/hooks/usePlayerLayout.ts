import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { readStoredValue, writeStoredValue } from "../lib/storage";

type DesktopDock = "floating" | "left" | "right" | "bottom";
export type ResizeEdge = "left" | "right" | "top" | "bottom" | "bottom-left" | "bottom-right";
interface PlayerLayout {
	dock: DesktopDock;
	// 옮긴 적이 없으면 null이고, 그때는 오른쪽 아래에 둔다.
	x: number | null;
	y: number | null;
	width: number;
	height: number;
	bottomHeight: number;
}
const initial: PlayerLayout = { dock: "floating", x: null, y: null, width: 360, height: 560, bottomHeight: 72 };
const margin = 24;
const emptyHeight = 280;
const cornerSize = 76;
const key = "songbook-player-layout";
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)));
function isLayout(value: unknown): value is PlayerLayout {
	if (!value || typeof value !== "object") return false;
	const layout = value as PlayerLayout;
	return ["floating", "left", "right", "bottom"].includes(layout.dock) &&
		[layout.x, layout.y].every((value) => value === null || Number.isFinite(value)) &&
		[layout.width, layout.height, layout.bottomHeight].every(Number.isFinite);
}

export function usePlayerLayout(open: boolean, active: boolean, empty: boolean) {
	const [layout, setLayout] = useState(() => {
		const saved = readStoredValue(key, initial, isLayout);
		// 예전 처음 위치(왼쪽 위)에서 옮기지 않았다면 새 처음 위치를 쓴다.
		return saved.x === 40 && saved.y === 40 ? { ...saved, x: null, y: null } : saved;
	});
	const [minimized, setMinimized] = useState(false);
	const [mobileExpanded, setMobileExpanded] = useState(false);
	const [listOpen, setListOpen] = useState(false);
	const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
	const [candidate, setCandidate] = useState<DesktopDock | null>(null);
	const [moving, setMoving] = useState(false);
	const [reservedDock, setReservedDock] = useState<DesktopDock | null>(null);
	const panelRef = useRef<HTMLElement>(null);
	const cancelRef = useRef<(() => void) | null>(null);
	const mobile = viewport.width < 768 || (viewport.width < 1024 && viewport.height < 500 && window.matchMedia("(pointer: coarse)").matches);
	const width = clamp(layout.width, 360, Math.min(640, viewport.width - 320));
	const dock = mobile ? (mobileExpanded ? "expanded" : "bottom") : layout.dock;
	const compact = mobile ? !mobileExpanded : minimized || dock === "bottom";
	const mobileVideoVisible = mobile && (!compact || active);
	const sideDocked = dock === "left" || dock === "right";
	const bottomHeight = clamp(layout.bottomHeight, 72, Math.min(260, viewport.height * .5));
	const minHeight = Math.min(480, viewport.height - 16);
	const expandedHeight = empty ? emptyHeight : clamp(layout.height, minHeight, viewport.height - 16);
	const height = compact ? 72 : expandedHeight;
	const mobileBarHeight = mobileVideoVisible ? 272 : 72;
	const x = layout.x === null ? viewport.width - width - margin : clamp(layout.x, -width / 2, viewport.width - width / 2);
	const y = layout.y === null ? (sideDocked ? 40 : Math.max(0, viewport.height - height - margin))
		: clamp(layout.y, 0, viewport.height - (sideDocked ? height : height / 2));

	useEffect(() => {
		const resize = () => {
			cancelRef.current?.();
			setViewport({ width: window.innerWidth, height: window.innerHeight });
		};
		window.addEventListener("resize", resize);
		return () => { window.removeEventListener("resize", resize); cancelRef.current?.(); };
	}, []);
	useEffect(() => { if (reservedDock === null) writeStoredValue(key, layout); }, [layout, reservedDock]);
	useEffect(() => { if (!open) cancelRef.current?.(); }, [open]);

	const place = (value: string) => {
		cancelRef.current?.();
		if (mobile) {
			setMobileExpanded(value === "expanded");
			return;
		}
		setMinimized(false);
		setListOpen(false);
		setLayout((prev) => ({ ...prev, dock: value as DesktopDock }));
	};
	const begin = (event: ReactPointerEvent<HTMLElement>, resize?: ResizeEdge) => {
		if (mobile || event.button !== 0 || !event.isPrimary || event.defaultPrevented ||
			(!resize && (event.target as Element).closest("button, select, input, textarea, a, details, summary, [contenteditable], [data-player-no-drag], [role='separator']"))) return;
		event.preventDefault();
		event.stopPropagation();
		cancelRef.current?.();
		const original = layout;
		const wasMinimized = minimized;
		const rect = panelRef.current?.getBoundingClientRect();
		if (!rect) return;
		const handle = event.currentTarget;
		handle.setPointerCapture(event.pointerId);
		setReservedDock(original.dock);
		const startX = event.clientX;
		const startY = event.clientY;
		const offsetX = original.dock === "bottom" ? (startX - rect.left) / rect.width * width : startX - rect.left;
		const offsetY = original.dock === "bottom" ? (startY - rect.top) / rect.height * height : startY - rect.top;
		let nextDock: DesktopDock | null = null;
		let started = false;
		let detached = false;
		const move = (pointer: PointerEvent) => {
			if (pointer.pointerId !== event.pointerId) return;
			const dx = pointer.clientX - startX;
			const dy = pointer.clientY - startY;
			if (!started && Math.hypot(dx, dy) < 5) return;
			started = true;
			setMoving(true);
			if (resize) {
				if (original.dock === "bottom") {
					setLayout((prev) => ({ ...prev, bottomHeight: clamp(bottomHeight - dy, 72, Math.min(260, viewport.height * .5)) }));
					return;
				}
				const top = resize === "top" ? clamp(rect.top + dy, 0, rect.bottom - minHeight) : rect.top;
				const nextHeight = resize === "top" ? rect.bottom - top
					: clamp(rect.height + dy, minHeight, viewport.height - rect.top - (sideDocked ? 0 : 8));
				// 왼쪽 테두리를 잡으면 오른쪽 끝을 고정한 채 너비를 바꾼다.
				const fromLeft = resize === "left" || resize === "bottom-left";
				const nextWidth = resize !== "top" && resize !== "bottom"
					? clamp(width + (fromLeft ? -dx : dx), 360, Math.min(640, viewport.width - 320)) : width;
				setLayout((prev) => ({ ...prev, width: nextWidth,
					...(original.dock === "floating" ? { x: fromLeft ? rect.right - nextWidth : rect.left, y: top } : {}),
					...(resize !== "left" && resize !== "right" ? { height: nextHeight, y: top } : {}),
				}));
				return;
			}
			if (sideDocked && !detached && Math.abs(dx) <= 48 && !pointer.altKey) {
				setLayout((prev) => ({ ...prev, y: clamp(rect.top + dy, 0, viewport.height - rect.height) }));
				return;
			}
			if (original.dock === "bottom") setMinimized(true);
			detached = true;
			const nextX = pointer.clientX - offsetX;
			const nextY = pointer.clientY - offsetY;
			const edges: { dock: DesktopDock; distance: number }[] = [
				{ dock: "left", distance: Math.abs(pointer.clientX) },
				{ dock: "right", distance: Math.abs(viewport.width - pointer.clientX) },
				{ dock: "bottom", distance: Math.abs(viewport.height - pointer.clientY) },
			];
			const nearest = edges.filter((edge) => edge.distance <= 64).sort((a, b) => a.distance - b.distance)[0];
			const previous = edges.find((edge) => edge.dock === nextDock);
			// 포인터와 화면 가장자리의 거리만으로 도킹을 판정한다.
			nextDock = pointer.altKey ? null : previous && previous.distance <= 96 && (!nearest || previous.distance <= nearest.distance + 16)
				? previous.dock : nearest?.dock ?? null;
			setCandidate(nextDock);
			setLayout((prev) => ({ ...prev, dock: "floating", x: clamp(nextX, -width / 2, viewport.width - width / 2), y: clamp(nextY, 0, viewport.height - height / 2) }));
		};
		const finish = (cancel: boolean) => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			window.removeEventListener("pointercancel", abort);
			window.removeEventListener("keydown", escape, true);
			window.removeEventListener("blur", abort);
			handle.removeEventListener("lostpointercapture", abort);
			if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
			if (cancel) { setLayout(original); setMinimized(wasMinimized); }
			else if (started && !resize && nextDock) {
				setMinimized(false);
				setLayout((prev) => ({ ...prev, dock: nextDock!, y: clamp(prev.y ?? 0, 0, viewport.height - expandedHeight) }));
			}
			setCandidate(null);
			setMoving(false);
			setReservedDock(null);
			cancelRef.current = null;
		};
		const up = (pointer: PointerEvent) => { if (pointer.pointerId === event.pointerId) finish(false); };
		const abort = () => finish(true);
		const escape = (keyboard: KeyboardEvent) => { if (keyboard.key === "Escape") { keyboard.preventDefault(); keyboard.stopPropagation(); finish(true); } };
		cancelRef.current = abort;
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
		window.addEventListener("pointercancel", abort);
		window.addEventListener("keydown", escape, true);
		window.addEventListener("blur", abort);
		handle.addEventListener("lostpointercapture", abort);
	};

	const panelStyle: CSSProperties = mobile
		? { left: 0, right: 0, bottom: 0, height: compact
			? `calc(${mobileBarHeight}px + env(safe-area-inset-bottom, 0px))`
			: `min(${empty ? emptyHeight : 680}px, calc(100dvh - env(safe-area-inset-top, 0px) - 12px))` }
		: dock === "floating" ? { left: x, top: y, width, height }
		: dock === "bottom" ? { left: 0, right: 0, bottom: 0, height: bottomHeight }
		: { [dock]: 0, top: y, width, height };
	const contentDock = reservedDock ?? dock;
	const contentStyle: CSSProperties = !open ? {} : mobile
		? { paddingBottom: `calc(${compact ? mobileBarHeight : 72}px + env(safe-area-inset-bottom, 0px))` }
		: contentDock === "left" && !minimized ? { paddingLeft: width } : contentDock === "right" && !minimized ? { paddingRight: width } : contentDock === "bottom" ? { paddingBottom: bottomHeight } : {};
	// 오른쪽 아래의 맨 위로 버튼이 플레이어와 겹치지 않게 비켜 줄 거리
	const coversCorner = dock === "floating" && x + width > viewport.width - cornerSize && y + height > viewport.height - cornerSize;
	const cornerOffset = !open || mobile ? { right: 0, bottom: 0 }
		: coversCorner ? (x >= cornerSize ? { right: viewport.width - x, bottom: 0 } : { right: 0, bottom: viewport.height - y })
		: { right: Number(contentStyle.paddingRight) || 0, bottom: Number(contentStyle.paddingBottom) || 0 };
	return { panelRef, panelStyle, contentStyle, cornerOffset, dock, mobile, mobileVideoVisible, moving, candidate, begin, place, compact, minimized, listOpen,
		listAbove: mobile || (typeof panelStyle.bottom === "number" ? viewport.height - panelStyle.bottom - Number(panelStyle.height) > viewport.height / 2
			: typeof panelStyle.top === "number" && panelStyle.top > viewport.height / 2),
		toggleList: () => setListOpen((prev) => !prev),
		toggleMinimized: () => {
			cancelRef.current?.();
			if (mobile) { setMobileExpanded((prev) => !prev); return; }
			if (!minimized && sideDocked) setLayout((prev) => ({ ...prev, dock: "floating", x: dock === "left" ? 16 : viewport.width - width - 16, y }));
			// 아래쪽에 옮겨 둔 작은 바를 펼칠 때 화면 밖으로 잘리지 않게 한다.
			if (minimized) setLayout((prev) => (prev.y === null ? prev : { ...prev, y: clamp(prev.y, 0, viewport.height - expandedHeight) }));
			setMinimized((prev) => !prev);
			setListOpen(false);
		},
		resizeBy: (edge: ResizeEdge, delta: number) => setLayout((prev) => {
			if (dock === "bottom") return { ...prev, bottomHeight: clamp(bottomHeight + delta, 72, Math.min(260, viewport.height * .5)) };
			if (edge === "left" || edge === "right") {
				const nextWidth = clamp(width + delta, 360, Math.min(640, viewport.width - 320));
				return { ...prev, width: nextWidth, ...(dock === "floating" ? { x: edge === "left" ? x + width - nextWidth : x } : {}) };
			}
			const top = edge === "top" ? clamp(y - delta, 0, y + height - minHeight) : y;
			const nextHeight = edge === "top" ? y + height - top : clamp(height + delta, minHeight, viewport.height - y);
			return { ...prev, y: top, height: nextHeight };
		}),
		reset: () => { cancelRef.current?.(); setLayout(initial); setMinimized(false); setListOpen(false); } };
}
