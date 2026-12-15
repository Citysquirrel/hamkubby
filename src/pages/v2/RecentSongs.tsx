import { useMemo, useState, type UIEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import type { Song } from "../../config/types";
import { formatDateToYYYYMMDD } from "../../lib/date";
import { toQueueTrack } from "../../lib/player";
import { formatSungDate, songKey, type Broadcast } from "../../lib/songbook";
import { youtubeVideosQueryOptions } from "../../lib/youtube";
import { usePlayerStore } from "../../store/usePlayerStore";
import { QueueToggle } from "./SongHistory";
import { VideoImage } from "./VideoImage";

const broadcastStep = 6;
const songLimit = 4;
const fadeSize = 28;

// 위로 지나간 내용이 있을 때만 위쪽을 흐리게 한다. 맨 위에서는 제목이 흐려지지 않는다.
function fadeTop(event: UIEvent<HTMLDivElement>) {
	const element = event.currentTarget;
	element.style.setProperty("--kub-recent-fade-top", `${Math.min(element.scrollTop, fadeSize)}px`);
}

export function RecentSongs({
	broadcasts,
	onSelect,
}: {
	broadcasts: Broadcast[];
	onSelect: (song: Song) => void;
}) {
	const add = usePlayerStore((state) => state.add);
	const videos = useQuery(youtubeVideosQueryOptions);
	const videoById = useMemo(() => new Map(videos.data?.map((video) => [video.id, video])), [videos.data]);
	const [limit, setLimit] = useState(broadcastStep);
	const [expanded, setExpanded] = useState<string[]>([]);

	return (
		<aside className="kub-recent" aria-labelledby="kub-recent-title">
			<div className="kub-recent-scroll" onScroll={fadeTop}>
				<h2 id="kub-recent-title">최근 부른 노래</h2>
				{!broadcasts.length && <p className="kub-recent-empty">아직 등록된 가창 기록이 없어요.</p>}
				{broadcasts.slice(0, limit).map((broadcast) => {
					const video = videoById.get(broadcast.videoId);
					const title = video?.title.replace(/^\s*\[\d{2}\.\d{2}\.\d{2}\]\s*/, "") || broadcast.title;
					const records = expanded.includes(broadcast.key) ? broadcast.records : broadcast.records.slice(0, songLimit);
					const date = formatDateToYYYYMMDD(broadcast.sungAt);
					const [year, month, day] = date.split("-").map(Number);
					const heading = (
						<span>
							<time dateTime={date}>
								{formatSungDate(broadcast.sungAt)}
								<span className="kub-recent-date">{`${year}년 ${month}월 ${day}일`}</span>
							</time>
							{title && <span>{title}</span>}
						</span>
					);
					return (
						<section key={broadcast.key}>
							{broadcast.videoId ? (
								<a
									className="kub-recent-video"
									href={`https://www.youtube.com/watch?v=${broadcast.videoId}`}
									target="_blank"
									rel="noopener noreferrer"
								>
									<span className="kub-recent-thumbnail">
										<VideoImage
											src={video?.thumbnailUrl || `https://i.ytimg.com/vi/${broadcast.videoId}/hqdefault.jpg`}
											size="mqdefault"
										/>
									</span>
									{heading}
								</a>
							) : (
								<div className="kub-recent-video">{heading}</div>
							)}
							<ul>
								{records.map(({ song, history }) => {
									const track = toQueueTrack(song, history);
									return (
										<li key={`${songKey(song)}:${history.id}`}>
											<button className="kub-recent-song" title={`${song.title} - ${song.artist}`} onClick={() => onSelect(song)}>
												{song.title}
												<small>{song.artist}</small>
											</button>
											{track && (
												<>
													<button
														className="kub-recent-play"
														aria-label={`${song.title} 영상 재생`}
														title="바로 재생"
														onClick={() => add(track, true)}
													>
														<Play aria-hidden="true" />
													</button>
													<QueueToggle track={track} label={song.title} />
												</>
											)}
										</li>
									);
								})}
							</ul>
							{broadcast.records.length > records.length && (
								<button className="kub-recent-more" onClick={() => setExpanded([...expanded, broadcast.key])}>
									{broadcast.records.length - records.length}곡 더 보기
								</button>
							)}
						</section>
					);
				})}
				{broadcasts.length > limit && (
					<button className="kub-recent-more" onClick={() => setLimit(limit + broadcastStep)}>
						이전 방송 더 보기
					</button>
				)}
			</div>
		</aside>
	);
}
