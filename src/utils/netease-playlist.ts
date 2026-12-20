import { z } from "astro/zod";

const trackSchema = z.object({
	id: z.number().int().positive(),
	name: z.string().trim().min(1),
	artists: z.array(z.object({ name: z.string() })),
	album: z.object({ picUrl: z.string().nullish() }),
	duration: z.number().nonnegative(),
});

const playlistSchema = z.object({
	code: z.literal(200),
	result: z.object({
		id: z.number(),
		tracks: z.array(trackSchema).min(1),
	}),
});

// 只在构建端请求公开歌单。输出仅包含播放器实际使用的曲目信息。
export async function fetchNeteasePlaylist(id: string) {
	const response = await fetch(
		`https://music.163.com/api/playlist/detail?id=${encodeURIComponent(id)}`,
		{ signal: AbortSignal.timeout(8000) },
	);
	if (!response.ok) {
		throw new Error(`NetEase HTTP ${response.status}`);
	}
	const { result } = playlistSchema.parse(await response.json());
	if (String(result.id) !== id) {
		throw new Error("Unexpected NetEase playlist ID");
	}

	return result.tracks.map(({ id, name, artists, album, duration }) => ({
		id,
		name,
		artist: artists.map((artist) => artist.name).join(" / "),
		duration: Math.round(duration / 1000),
		pic:
			album.picUrl?.replace(/^http:/, "https:") || "/favicon/favicon.ico",
		// 保留稳定的歌曲入口，不保存重定向后会过期的媒体地址。
		url: `https://music.163.com/song/media/outer/url?id=${id}.mp3`,
	}));
}
