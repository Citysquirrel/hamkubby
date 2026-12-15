import type { ComponentType } from "react";
import { createBrowserRouter, Navigate, redirect } from "react-router-dom";
import { generateRoomId, isValidRoomId } from "./lib/generate";
import { v2Routes } from "./router-v2";

// 구버전·OBS 화면은 그 주소로 들어올 때만 불러온다. 첫 로딩 동안 OBS 화면에 아무것도 띄우지 않는다.
const page = (load: () => Promise<{ default: ComponentType }>) => ({
	HydrateFallback: () => null,
	lazy: async () => ({ Component: (await load()).default }),
});

const findLastManagedRoom = () => {
	for (let i = 0; i < localStorage.length; i++) {
		const key = localStorage.key(i);
		if (key && key.startsWith("obs_pin_")) {
			const savedRoomId = key.replace("obs_pin_", "");
			if (isValidRoomId(savedRoomId)) {
				return savedRoomId;
			}
		}
	}
	return null;
};

const redirectToRoom = () => {
	const lastRoom = findLastManagedRoom();
	if (lastRoom) {
		return redirect(`/obs/admin/${lastRoom}`);
	}
	return redirect(`/obs/admin/${generateRoomId()}`);
};

export const router = createBrowserRouter([
	...v2Routes,
	{
		path: "/old",
		...page(() => import("./App")),
		children: [{ index: true, ...page(() => import("./pages/SongBook")) }],
	},
	{
		path: "/obs",
		children: [
			{
				path: "admin",
				loader: redirectToRoom,
			},
			{
				path: "admin/:roomId?",
				loader: ({ params }) => {
					if (!isValidRoomId(params.roomId)) {
						return redirectToRoom();
					}
					return null;
				},
				...page(() => import("@pages/obs/AdminPanel")),
			},
			{
				path: "overlay/:roomId",
				...page(() => import("@pages/obs/OverlayScreen")),
			},
			{
				path: "nowplaying/:roomId",
				...page(() => import("./pages/obs/NowPlayingWidgetScreen")),
			},
			{
				path: "dock/:roomId",
				...page(() => import("./pages/obs/DockPanel")),
			},
			{
				path: "*",
				element: <Navigate to="/" replace />,
			},
		],
	},

	{
		path: "*",
		element: <Navigate to="/" replace />,
	},
]);
