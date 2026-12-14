import { useState } from "react";
import { Film } from "lucide-react";

const youtubeThumbnailPattern =
	/^(https:\/\/(?:i\d?\.ytimg\.com|img\.youtube\.com)\/vi(?:_webp)?\/[\w-]{11}\/)(?:default|mqdefault|hqdefault|sddefault|maxresdefault)(\.(?:jpg|webp)(?:[?#].*)?)$/;

type ThumbnailSize = "mqdefault" | "hqdefault" | "sddefault";

export function youtubeThumbnailUrl(src: string, size: ThumbnailSize) {
	return src.replace(youtubeThumbnailPattern, `$1${size}$2`);
}

export function VideoImage({ src, size: preferredSize = "hqdefault" }: { src: string; size?: ThumbnailSize }) {
	const [failed, setFailed] = useState(false);
	const [size, setSize] = useState(preferredSize);
	const fallBack = () => {
		if (size !== "hqdefault" && youtubeThumbnailPattern.test(src)) setSize("hqdefault");
		else setFailed(true);
	};
	if (failed || !src) return <Film className="kub-video-fallback" aria-hidden="true" />;
	return (
		<img
			src={youtubeThumbnailUrl(src, size)}
			alt=""
			loading={preferredSize === "sddefault" ? "eager" : "lazy"}
			decoding="async"
			draggable={false}
			onLoad={(event) => {
				// 미제공 해상도에 HTTP 200으로 반환되는 작은 대체 이미지도 처리한다.
				if (size !== "hqdefault" && event.currentTarget.naturalWidth <= 120) fallBack();
			}}
			onError={fallBack}
		/>
	);
}
