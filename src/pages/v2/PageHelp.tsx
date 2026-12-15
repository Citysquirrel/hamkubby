import { useEffect, useRef, type ReactNode } from "react";
import { Copy, Play, Plus, Star, X } from "lucide-react";
import { songSheetUrl } from "../../lib/songbook";
import { tagTones } from "./SongRow";
import { usePageScrollLock } from "../../hooks/usePageScrollLock";

const levels = ["일반곡", "잘몰라", "피토곡", "우엑곡"];

function Tag({ kind }: { kind: string }) {
	return <span className={`kub-tag kub-tag-${tagTones[kind] ?? "brown"}`}>{kind}</span>;
}

// 화면에 보이는 표시를 왼쪽에, 뜻을 오른쪽에 둔다. 표시가 넓으면(wide) 뜻을 아래에 둔다.
function Legend({ items }: { items: [ReactNode, ReactNode, "wide"?][] }) {
	return (
		<dl className="kub-help-legend">
			{items.map(([mark, meaning, wide], index) => (
				<div key={index} data-wide={wide && "true"}>
					<dt>{mark}</dt>
					<dd>{meaning}</dd>
				</div>
			))}
		</dl>
	);
}

function SongbookHelp() {
	return (
		<>
			<section className="kub-help-steps" aria-labelledby="kub-help-request">
				<h3 id="kub-help-request">신청하는 방법</h3>
				<ol>
					<li>
						곡 옆의 <Copy className="kub-help-glyph" aria-label="복사" /> 버튼으로 ‘제목 - 가수’를 복사해요.
					</li>
					<li>
						<a href={songSheetUrl} target="_blank" rel="noopener noreferrer">
							원본 노래책
						</a>
						의 가격에 맞춰 미션으로 신청해요.
					</li>
				</ol>
			</section>
			<Legend
				items={[
					[
						<span className="kub-help-tags">
							{levels.map((level) => (
								<Tag key={level} kind={level} />
							))}
						</span>,
						"쿠비가 등록한 곡이에요. 난이도마다 신청 가격이 달라요.",
						"wide",
					],
					[<Tag kind="추가곡" />, "방송에서 부른 기록으로 더한 곡이에요."],
					[<Star className="kub-help-glyph kub-help-star" aria-label="별표" />, "개발자가 추천하는 영상이 있어요."],
					[
						<img
							className="kub-help-glyph"
							src="/images/v2/kubby_idk.png"
							alt="잘 모르겠음 표시"
							width={20}
							height={20}
						/>,
						"쿠비가 잘 모르는 곡일 수 있어요.",
					],
					[
						<span className="kub-help-glyphs">
							<Play className="kub-help-glyph kub-help-play" aria-label="재생" />
							<Plus className="kub-help-glyph" aria-label="담기" />
						</span>,
						"부른 영상을 바로 재생하거나 플레이어 대기열에 담아요.",
					],
				]}
			/>
		</>
	);
}

export function PageHelp({ onClose }: { onClose: () => void }) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	usePageScrollLock();

	useEffect(() => {
		const dialog = dialogRef.current;
		dialog?.showModal();
		return () => dialog?.close();
	}, []);

	return (
		<dialog
			ref={dialogRef}
			className="kub-dialog kub-help-dialog"
			aria-labelledby="kub-help-title"
			onClose={onClose}
			// 글자 키로 검색창에 가는 단축키가 안내 창 뒤에서 동작하지 않게 막는다.
			onKeyDown={(event) => event.stopPropagation()}
			onClick={(event) => {
				// 창 바깥(배경)을 누르면 닫는다. 창 안쪽 여백을 누른 것은 무시한다.
				if (event.target !== event.currentTarget) return;
				const rect = event.currentTarget.getBoundingClientRect();
				if (
					event.clientX < rect.left ||
					event.clientX > rect.right ||
					event.clientY < rect.top ||
					event.clientY > rect.bottom
				)
					event.currentTarget.close();
			}}
		>
			<header className="kub-dialog-header">
				<h2 id="kub-help-title">이용 안내</h2>
				<button
					className="kub-help-close kub-icon-button"
					aria-label="이용 안내 닫기"
					onClick={() => dialogRef.current?.close()}
				>
					<X aria-hidden="true" />
				</button>
			</header>
			<SongbookHelp />
		</dialog>
	);
}

