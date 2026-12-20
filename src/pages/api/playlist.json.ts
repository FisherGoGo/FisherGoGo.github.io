import { musicPlayerConfig } from "@/config";
import backup from "@/data/netease-playlist.json";
import { fetchNeteasePlaylist } from "@/utils/netease-playlist";

// Astro 在构建时生成静态 JSON，GitHub Pages 无需运行代理服务。
export async function GET() {
	const { enable, mode, meting_api, server, type, id } = musicPlayerConfig;
	if (
		!enable ||
		mode !== "meting" ||
		meting_api !== "/api/playlist.json" ||
		server !== "netease" ||
		type !== "playlist" ||
		!id
	) {
		return Response.json([]);
	}

	try {
		return Response.json(await fetchNeteasePlaylist(id));
	} catch (error) {
		// 切换歌单后不能把上一个 ID 的备份误当成新歌单。
		const songs = backup.id === id ? backup.songs : [];
		// eslint-disable-next-line no-console -- 在构建日志中区分实时同步与使用备份。
		console.warn(
			`NetEase playlist ${id} unavailable, using ${songs.length} saved tracks.`,
			error,
		);
		return Response.json(songs);
	}
}
