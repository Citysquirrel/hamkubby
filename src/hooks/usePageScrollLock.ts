import { useEffect } from "react";

// 스크롤바를 숨기면 페이지 폭이 넓어져 화면이 흔들린다. 스크롤바는 그대로 두고 페이지가 움직이지 않게만 막는다.
let locks = 0;
let release: (() => void) | null = null;

const scrollKeys: Record<string, [number, number]> = {
	ArrowUp: [0, -1],
	ArrowDown: [0, 1],
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	PageUp: [0, -1],
	PageDown: [0, 1],
	Home: [0, -1],
	End: [0, 1],
	" ": [0, 1],
};

// 대상에서 위로 올라가며 그 방향으로 더 스크롤할 수 있는 요소(대화상자 안 목록 등)가 있는지 본다. 페이지 자체는 빼고 본다.
function canScroll(target: EventTarget | null, dx: number, dy: number) {
	const page: Element[] = [document.body, document.documentElement];
	for (let element = target instanceof Element ? target : null; element && !page.includes(element); element = element.parentElement) {
		const { overflowX, overflowY } = getComputedStyle(element);
		if (dy && /auto|scroll|overlay/.test(overflowY) && (dy < 0 ? element.scrollTop > 0 : element.scrollTop + element.clientHeight < element.scrollHeight - 1))
			return true;
		if (dx && /auto|scroll|overlay/.test(overflowX) && (dx < 0 ? element.scrollLeft > 0 : element.scrollLeft + element.clientWidth < element.scrollWidth - 1))
			return true;
	}
	return false;
}

function lockPage() {
	const left = window.scrollX;
	const top = window.scrollY;
	let touch: { x: number; y: number } | null = null;

	const onWheel = (event: WheelEvent) => {
		if (!event.ctrlKey && !canScroll(event.target, event.deltaX, event.deltaY)) event.preventDefault();
	};
	const onTouchStart = (event: TouchEvent) => {
		const point = event.touches[0];
		touch = point ? { x: point.clientX, y: point.clientY } : null;
	};
	const onTouchMove = (event: TouchEvent) => {
		const point = event.touches[0];
		// 두 손가락 확대는 막지 않는다.
		if (!touch || !point || event.touches.length > 1) return;
		const allowed = canScroll(event.target, touch.x - point.clientX, touch.y - point.clientY);
		touch = { x: point.clientX, y: point.clientY };
		if (!allowed && event.cancelable) event.preventDefault();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		const direction = scrollKeys[event.key];
		const target = event.target instanceof Element ? event.target : null;
		if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
		if (target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
		if (event.key === " " && target?.closest("button, a, summary, [role='button']")) return;
		const [dx, dy] = event.key === " " && event.shiftKey ? [0, -1] : direction;
		if (!canScroll(target, dx, dy)) event.preventDefault();
	};
	// 스크롤바 끌기처럼 위에서 막을 수 없는 이동은 제자리로 되돌린다.
	const onScroll = () => {
		if (window.scrollX !== left || window.scrollY !== top) window.scrollTo({ left, top, behavior: "instant" });
	};

	window.addEventListener("wheel", onWheel, { passive: false });
	window.addEventListener("touchstart", onTouchStart, { passive: true });
	window.addEventListener("touchmove", onTouchMove, { passive: false });
	window.addEventListener("keydown", onKeyDown, true);
	window.addEventListener("scroll", onScroll);
	return () => {
		window.removeEventListener("wheel", onWheel);
		window.removeEventListener("touchstart", onTouchStart);
		window.removeEventListener("touchmove", onTouchMove);
		window.removeEventListener("keydown", onKeyDown, true);
		window.removeEventListener("scroll", onScroll);
	};
}

// 대화상자가 열려 있는 동안 페이지 스크롤을 막는다. 여러 개가 겹쳐 열려도 마지막 것이 닫힐 때 푼다.
export function usePageScrollLock() {
	useEffect(() => {
		if (locks++ === 0) release = lockPage();
		return () => {
			if (--locks === 0) {
				release?.();
				release = null;
			}
		};
	}, []);
}
