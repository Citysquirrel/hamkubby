import { useEffect, useRef } from "react";

interface Body {
	src: string;
	/** 멈춰 있을 때의 각도(도) */
	rest: number;
	/** 회전축의 높이. 0은 그림 맨 위, 1은 맨 아래 */
	pivotY: number;
	/** 제자리로 되돌리는 힘. 0이면 돌다가 멈춘 각도에 선다. */
	spring: number;
	friction: number;
	/** 포인터 속도가 회전으로 옮겨지는 비율 */
	grip: number;
	/** 도/초 */
	maxSpeed: number;
	/** nudge가 바뀔 때 주는 회전 속도(도/초) */
	kick: number;
	/** 화면에 나타날 때도 kick을 준다. */
	kickOnMount?: boolean;
}

const knot: Body = {
	src: "/images/v2/head_knot.svg",
	rest: 0,
	pivotY: 0.28,
	spring: 81,
	friction: 2.8,
	grip: 0.35,
	maxSpeed: 500,
	kick: -90,
	kickOnMount: true,
};
const flower: Body = {
	src: "/images/v2/head_flower.svg",
	rest: -12,
	pivotY: 0.5,
	spring: 0,
	friction: 2.5,
	grip: 0.25,
	maxSpeed: 1600,
	kick: 900,
};

type Point = { x: number; y: number };

/** 선분이 상자를 지나는 구간에서 원점(회전축)에 가장 가까운 점. 닿지 않으면 null */
function contactPoint(from: Point, to: Point, left: number, top: number, right: number, bottom: number): Point | null {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	let enter = 0;
	let leave = 1;
	for (const [start, delta, min, max] of [
		[from.x, dx, left, right],
		[from.y, dy, top, bottom],
	]) {
		if (!delta) {
			if (start < min || start > max) return null;
			continue;
		}
		const a = (min - start) / delta;
		const b = (max - start) / delta;
		enter = Math.max(enter, Math.min(a, b));
		leave = Math.min(leave, Math.max(a, b));
	}
	if (enter > leave) return null;
	const nearest = -(from.x * dx + from.y * dy) / (dx * dx + dy * dy || 1);
	const t = Math.min(leave, Math.max(enter, nearest));
	return { x: from.x + dx * t, y: from.y + dy * t };
}

/** 포인터가 스치는 방향과 빠르기에 따라 도는 장식. 클릭은 가로채지 않는다. */
function Ornament({ body, className, nudge }: { body: Body; className: string; nudge: number }) {
	const boxRef = useRef<HTMLSpanElement>(null);
	const imageRef = useRef<HTMLImageElement>(null);
	const pushRef = useRef<(speed: number) => void>(undefined);
	const lastNudge = useRef(body.kickOnMount ? -1 : nudge);

	useEffect(() => {
		const box = boxRef.current;
		const image = imageRef.current;
		if (!box || !image) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		const still = () => reduced.matches || box.closest<HTMLElement>("[data-effects]")?.dataset.effects === "false";
		let angle = body.rest;
		let speed = 0;
		let frame = 0;
		let previousTime = 0;
		let previous: (Point & { time: number }) | null = null;

		const step = (time: number) => {
			const seconds = Math.min(0.032, (time - previousTime) / 1000);
			previousTime = time;
			speed -= (body.spring * (angle - body.rest) + body.friction * speed) * seconds;
			angle += speed * seconds;
			const resting = Math.abs(speed) < 4 && (!body.spring || Math.abs(angle - body.rest) < 0.3);
			if (resting) {
				speed = 0;
				if (body.spring) angle = body.rest;
			}
			image.style.rotate = `${angle}deg`;
			frame = resting ? 0 : requestAnimationFrame(step);
		};
		const push = (next: number) => {
			if (still()) return;
			speed = next;
			if (frame) return;
			previousTime = performance.now();
			frame = requestAnimationFrame(step);
		};
		pushRef.current = push;

		const onPointerMove = (event: PointerEvent) => {
			const last = previous;
			previous = { x: event.clientX, y: event.clientY, time: event.timeStamp };
			const elapsed = event.timeStamp - (last?.time ?? 0);
			// 오래 멈췄거나 창 밖에 다녀온 뒤의 첫 이동은 빠르기를 알 수 없다.
			if (!last || elapsed <= 0 || elapsed > 120) return;

			const rect = box.getBoundingClientRect();
			const pivotX = rect.left + rect.width / 2;
			const pivotY = rect.top + rect.height * body.pivotY;
			// 그림과 함께 도는 좌표로 옮기면 기울어진 상태에서도 보이는 모양대로 닿는다.
			const radians = (-angle * Math.PI) / 180;
			const local = ({ x, y }: Point) => ({
				x: (x - pivotX) * Math.cos(radians) - (y - pivotY) * Math.sin(radians),
				y: (x - pivotX) * Math.sin(radians) + (y - pivotY) * Math.cos(radians),
			});
			const from = local(last);
			const to = local(previous);
			const top = -rect.height * body.pivotY;
			const hit = contactPoint(from, to, -rect.width / 2, top, rect.width / 2, top + rect.height);
			if (!hit) return;

			// 닿은 점이 포인터와 같은 속도로 움직일 때의 회전 속도 (r × v / r²)
			const arm = Math.max(Math.hypot(hit.x, hit.y), rect.width / 4);
			const turn = (hit.x * (to.y - from.y) - hit.y * (to.x - from.x)) / (arm * arm);
			const raw = ((turn * 180) / Math.PI / (elapsed / 1000)) * body.grip;
			const target = body.maxSpeed * Math.tanh(raw / body.maxSpeed);
			// 이미 더 빨리 돌고 있으면 밀리지 않는다.
			if ((target - speed) * target > 0) push(speed + (target - speed) * 0.6);
		};
		window.addEventListener("pointermove", onPointerMove, { passive: true });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("pointermove", onPointerMove);
		};
	}, [body]);

	useEffect(() => {
		if (lastNudge.current === nudge) return;
		lastNudge.current = nudge;
		pushRef.current?.(body.kick);
	}, [nudge, body]);

	return (
		<span ref={boxRef} className={`kub-ornament ${className}`} aria-hidden="true">
			<img
				ref={imageRef}
				src={body.src}
				alt=""
				draggable={false}
				style={{ rotate: `${body.rest}deg`, transformOrigin: `50% ${body.pivotY * 100}%` }}
			/>
		</span>
	);
}

/** 펼친 곡에 거는 매듭 책갈피. 곡을 복사할 때도 흔들린다. */
export function SongKnot({ nudge }: { nudge: number }) {
	return <Ornament body={knot} className="kub-song-knot" nudge={nudge} />;
}

/** 추천 5곡을 뜻하는 꽃. 다시 섞을 때도 돈다. */
export function FeaturedFlower({ nudge }: { nudge: number }) {
	return <Ornament body={flower} className="kub-featured-flower" nudge={nudge} />;
}
