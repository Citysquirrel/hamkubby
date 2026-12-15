import { useEffect } from "react";
import { toaster } from "../components/ui/toaster";

interface Spot {
	right: number;
	bottom: number;
}
interface Screen {
	width: number;
	height: number;
}

const margin = 16;
const gap = 12;
// 겹쳐 쌓인 알림은 한 장마다 이만큼 위로 나온다.
const stackPeek = toaster.attrs.gap;
// 알림이 비켜 줄 요소. 화면 위에 떠 있는 요소를 새로 만들면 여기에 더한다.
const obstacleSelector = [
	".kub-player",
	".kub-player-library",
	".kub-player-menu-content",
	".kub-player-volume-popup",
	".kub-go-top",
	'[data-scope="popover"][data-part="content"][data-state="open"]',
	"dialog[open]",
].join();
const controlSelector = "button, a, input, select, textarea, summary, iframe";

function findFreeSpot(obstacles: DOMRect[], toast: Screen, screen: Screen): Spot | null {
	const rights = [margin, ...obstacles.flatMap((box) => [screen.width - box.left + gap, screen.width - box.right - gap - toast.width])];
	const bottoms = [margin, ...obstacles.flatMap((box) => [screen.height - box.top + gap, screen.height - box.bottom - gap - toast.height])];
	// 같은 거리면 옆보다 위로 비킨다.
	const distance = (spot: Spot) => spot.right + spot.bottom * 0.9;
	return rights
		.flatMap((right) => bottoms.map((bottom) => ({ right, bottom })))
		.filter((spot) => isFree(spot, obstacles, toast, screen))
		.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

function isFree({ right, bottom }: Spot, obstacles: DOMRect[], toast: Screen, screen: Screen) {
	const left = screen.width - right - toast.width;
	const top = screen.height - bottom - toast.height;
	if (Math.min(left, top, right, bottom) < margin - 1) return false;
	return obstacles.every((box) => left >= box.right || left + toast.width <= box.left || top >= box.bottom || top + toast.height <= box.top);
}

// 가렸을 때 불편한 정도. 대기열은 빈 곳도 가리지 않고, 제목 줄의 버튼은 잠깐 가려도 된다.
function coverCost(element: Element | undefined) {
	if (!element) return 0;
	if (element.closest(".kub-player-library")) return 3;
	if (element.closest(controlSelector)) return element.closest(".kub-player-header") ? 1 : 3;
	return [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) ? 1 : 0;
}

// 빈자리가 없으면 글과 누를 수 있는 요소를 가장 적게 가리는 자리를 고른다.
function findLeastCoveredSpot(group: Element, toast: Screen, screen: Screen): Spot {
	const step = 8;
	const columns = [0.05, 0.23, 0.41, 0.59, 0.77, 0.95];
	let best = { right: margin, bottom: margin, covered: Infinity };
	for (const right of new Set([margin, Math.max(margin, screen.width - margin - toast.width)])) {
		const left = screen.width - right - toast.width;
		const rows: number[] = [];
		for (let y = screen.height - margin; y >= margin; y -= step) {
			rows.push(columns.reduce((sum, ratio) => sum + coverCost(
				document.elementsFromPoint(left + toast.width * ratio, y).find((element) => !group.contains(element)),
			), 0));
		}
		const size = Math.ceil(toast.height / step) + 1;
		for (let start = 0; start + size <= rows.length; start++) {
			const covered = rows.slice(start, start + size).reduce((sum, cost) => sum + cost, 0);
			if (covered < best.covered) best = { right, bottom: margin + start * step, covered };
		}
	}
	return best;
}

/** 알림이 떠 있는 동안 플레이어·팝오버 같은 다른 요소와 겹치지 않는 자리로 옮긴다. */
export function useToastPlacement() {
	useEffect(() => {
		const { style } = document.documentElement;
		let frame = 0;
		let spot: Spot | null = null;
		let measured = "";

		const reset = () => {
			spot = null;
			measured = "";
			for (const name of ["right", "bottom", "move"]) style.removeProperty(`--kub-toast-${name}`);
		};
		const update = () => {
			const toasts = [...document.querySelectorAll<HTMLElement>(".kub-toast")];
			if (!toasts.length && !toaster.getCount()) {
				frame = 0;
				reset();
				return;
			}
			frame = requestAnimationFrame(update);
			const opened = toasts.filter((toast) => toast.dataset.state === "open");
			const front = opened.find((toast) => "first" in toast.dataset) ?? opened[0];
			const group = front?.closest('[data-part="group"]');
			// 되돌리기를 누르려는 동안에는 움직이지 않는다.
			if (!front || !group || opened.some((toast) => toast.matches(":hover, :focus-within"))) return;

			const screen = { width: document.documentElement.clientWidth, height: window.innerHeight };
			const size = { width: front.offsetWidth, height: front.offsetHeight + stackPeek * (opened.length - 1) };
			const obstacles = [...document.querySelectorAll(obstacleSelector)]
				.filter((element) => element.checkVisibility({ visibilityProperty: true }))
				.map((element) => element.getBoundingClientRect());
			const next = JSON.stringify([screen, size, obstacles.map((box) => [box.left, box.top, box.right, box.bottom].map(Math.round))]);
			if (next === measured) return;
			measured = next;
			if (spot && isFree(spot, obstacles, size, screen)) return;

			// 처음 나타날 때는 바로 그 자리에, 떠 있던 알림은 미끄러지듯 옮긴다.
			style.setProperty("--kub-toast-move", spot ? "240ms" : "0s");
			spot = findFreeSpot(obstacles, size, screen) ?? findLeastCoveredSpot(group, size, screen);
			style.setProperty("--kub-toast-right", `${spot.right}px`);
			style.setProperty("--kub-toast-bottom", `${spot.bottom}px`);
		};

		const unsubscribe = toaster.subscribe(() => {
			if (!frame) frame = requestAnimationFrame(update);
		});
		return () => {
			unsubscribe();
			cancelAnimationFrame(frame);
			reset();
		};
	}, []);
}
