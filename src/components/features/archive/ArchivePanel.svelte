<script lang="ts">
	import I18nKey from "@i18n/i18nKey";
	import { i18n } from "@i18n/translation";
	import Icon from "@iconify/svelte";
	import type { Category } from "@utils/content-utils";
	import { getPostUrlBySlug, url } from "@utils/url-utils";
	import { onMount } from "svelte";

	interface Post {
		id: string;
		url?: string;
		title: string;
		category: string;
		tags: string[];
		date: string;
	}

	interface Group {
		name: string;
		entries: Post[];
		open: boolean;
	}

	export let posts: Post[];
	export let categories: Category[];

	const archiveUrl = url("/archive/");
	const uncategorized = i18n(I18nKey.uncategorized);
	let params = new URLSearchParams();
	let byDate = false;
	let query = "";
	let searchInput: HTMLInputElement;

	// 静态页先输出完整目录，浏览器再应用分享链接中的筛选条件。
	onMount(() => {
		params = new URLSearchParams(window.location.search);
		byDate = params.get("view") === "time";
	});

	$: tags = params.getAll("tag");
	$: selected = params.has("uncategorized")
		? [uncategorized]
		: params.getAll("category");
	$: hasFilters = !!(selected.length || tags.length);
	$: filtered = posts.filter(
		(post) =>
			(!tags.length || post.tags.some((tag) => tags.includes(tag))) &&
			(!selected.length ||
				selected.some(
					(name) =>
						// 兼容图论系列迁移前的分类链接
						name === post.category ||
						(name === "算法" && post.tags.includes("GraphAtlas")),
				)),
	);
	// 单独保存两种视图的展开状态。临时搜索只展开匹配项，清空后回到原处。
	$: topics = groupPosts(filtered, false, categories, hasFilters);
	$: years = groupPosts(filtered, true, [], hasFilters);
	$: groups = searchGroups(byDate ? years : topics, query);
	$: count = groups.reduce((total, group) => total + group.entries.length, 0);
	$: allOpen = groups.length > 0 && groups.every((group) => group.open);

	function groupPosts(
		entries: Post[],
		chronological: boolean,
		topics: Category[],
		expand: boolean,
	): Group[] {
		const groups = new Map<string, Post[]>();
		for (const { name } of topics) {
			groups.set(name, []);
		}

		// 主题内按写作顺序阅读，时间视图最新优先。同日发布的章节按文件编号排序。
		const ordered = [...entries].sort(
			(a, b) =>
				(chronological
					? b.date.localeCompare(a.date)
					: a.date.localeCompare(b.date)) ||
				a.id.localeCompare(b.id, "en", { numeric: true }),
		);
		for (const post of ordered) {
			const key = chronological ? post.date.slice(0, 4) : post.category;
			if (!groups.has(key)) {
				groups.set(key, []);
			}
			groups.get(key)?.push(post);
		}
		return [...groups]
			.filter(([, list]) => list.length)
			.map(([name, entries], index) => ({
				name,
				entries,
				open: expand || (chronological && index === 0),
			}));
	}

	function searchGroups(source: Group[], value: string): Group[] {
		const term = value.trim().toLowerCase();
		if (!term) {
			return source;
		}
		const words = term.split(/\s+/);
		return source
			.map(({ name, entries }) => ({
				name,
				open: true,
				entries: entries.filter((post) => {
					const text = [post.category, post.title, ...post.tags]
						.join(" ")
						.toLowerCase();
					return words.every((word) => text.includes(word));
				}),
			}))
			.filter((group) => group.entries.length);
	}

	function clearSearch() {
		query = "";
		searchInput.focus();
	}

	function setOpen(index: number, open: boolean) {
		if (groups[index].open !== open) {
			groups[index].open = open;
		}
	}

	function toggleAll() {
		const open = !allOpen;
		for (let i = 0; i < groups.length; i++) {
			setOpen(i, open);
		}
	}

	function viewUrl(current: URLSearchParams, chronological: boolean) {
		const next = new URLSearchParams(current);
		if (chronological) {
			next.set("view", "time");
		} else {
			next.delete("view");
		}
		return next.size ? `${archiveUrl}?${next}` : archiveUrl;
	}

	function changeView(event: MouseEvent, chronological: boolean) {
		if (
			event.button !== 0 ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey ||
			event.shiftKey
		) {
			return;
		}
		event.preventDefault();
		byDate = chronological;
		const next = viewUrl(params, byDate);
		history.replaceState({ ...history.state, url: next }, "", next);
	}

	function countText(n: number) {
		return `${n} ${i18n(n === 1 ? I18nKey.postCount : I18nKey.postsCount)}`;
	}
</script>

<div class="card-base archive px-5 py-6 sm:px-9 sm:py-8">
	<header class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-3xl font-bold text-90">{i18n(I18nKey.archive)}</h1>
			<span class="text-sm text-60" aria-live="polite"
				>{countText(count)}</span
			>
		</div>
		<nav class="views" class:byDate aria-label={i18n(I18nKey.postList)}>
			<a
				href={viewUrl(params, false)}
				data-no-swup
				on:click={(event) => changeView(event, false)}
				aria-current={!byDate ? "page" : undefined}
			>
				{i18n(I18nKey.byTopic)}
			</a>
			<a
				href={viewUrl(params, true)}
				data-no-swup
				on:click={(event) => changeView(event, true)}
				aria-current={byDate ? "page" : undefined}
			>
				{i18n(I18nKey.byDate)}
			</a>
		</nav>
	</header>

	<div class="mt-5 flex items-center gap-2 sm:gap-4">
		<div
			class="search flex flex-1 items-center min-w-0 h-11 rounded-xl transition-colors duration-150 bg-black/[0.04] hover:bg-black/[0.06] dark:bg-white/5 dark:hover:bg-white/10"
		>
			<Icon
				icon="material-symbols:search"
				class="ml-3 text-xl shrink-0 text-60"
			/>
			<input
				type="search"
				bind:this={searchInput}
				bind:value={query}
				on:keydown={(event) => {
					if (event.key === "Escape" && !event.isComposing) {
						clearSearch();
					}
				}}
				aria-label={i18n(I18nKey.archiveSearch)}
				placeholder={i18n(I18nKey.archiveSearch)}
				class="h-full min-w-0 flex-1 px-2 bg-transparent outline-none text-90"
			/>
			{#if query}
				<button
					type="button"
					class="btn-plain scale-animation rounded-lg w-10 h-10 shrink-0"
					aria-label={i18n(I18nKey.clearSearch)}
					on:click={clearSearch}
				>
					<Icon icon="material-symbols:close" class="text-xl" />
				</button>
			{/if}
		</div>
		<button
			type="button"
			class="toggle-all btn-plain scale-animation shrink-0 h-11 rounded-lg px-2 sm:px-3 font-medium"
			disabled={!groups.length}
			on:click={toggleAll}
		>
			{i18n(allOpen ? I18nKey.collapseAll : I18nKey.expandAll)}
		</button>
	</div>

	{#if hasFilters}
		<div
			class="filters mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-75"
		>
			{#each tags as tag}<span>#{tag}</span>{/each}
			{#each selected as name}<span>{name}</span>{/each}
			<a
				class="link-underline"
				href={byDate ? archiveUrl + "?view=time" : archiveUrl}
			>
				{i18n(I18nKey.allPosts)}
			</a>
		</div>
	{/if}

	{#key byDate}
		<div class="groups mt-5">
			{#each groups as group, index (group.name)}
				<details
					open={group.open}
					on:toggle={(event) =>
						setOpen(index, event.currentTarget.open)}
				>
					<summary class="expand-animation rounded-lg">
						<h2
							class="flex items-center gap-3 text-lg font-bold text-90 sm:text-xl"
						>
							{group.name}
							<span
								class="ml-auto shrink-0 text-sm font-normal text-60"
								>{countText(group.entries.length)}</span
							>
						</h2>
					</summary>
					<ul>
						{#each group.entries as post (post.id)}
							<li>
								<a
									class="entry transition-colors duration-150"
									href={post.url || getPostUrlBySlug(post.id)}
								>
									<span class="title">{post.title}</span>
									{#if byDate}<span
											class="hidden sm:block text-sm text-60"
											>{post.category}</span
										>{/if}
									<time datetime={post.date}
										>{byDate
											? post.date.slice(5)
											: post.date}</time
									>
								</a>
							</li>
						{/each}
					</ul>
				</details>
			{:else}
				<p class="text-60 py-8 text-center">
					{i18n(I18nKey.noMatchingPosts)}
				</p>
			{/each}
		</div>
	{/key}
</div>

<style>
	.archive {
		color: var(--content-meta);
	}
	.views {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		background: var(--btn-regular-bg);
		border-radius: 0.75rem;
		padding: 0.25rem;
	}
	.views::before {
		content: "";
		position: absolute;
		z-index: -1;
		inset: 0.25rem auto 0.25rem 0.25rem;
		width: calc(50% - 0.25rem);
		background: var(--card-bg);
		border-radius: 0.55rem;
		transition: transform var(--transition-duration)
			var(--transition-easing);
	}
	.views.byDate::before {
		transform: translateX(100%);
	}
	.views a {
		padding: 0.5rem 1rem;
		border-radius: 0.55rem;
		text-align: center;
		font-weight: 500;
		transition: color var(--transition-duration) var(--transition-easing);
	}
	.views a[aria-current],
	a:hover,
	.filters a,
	.toggle-all:enabled {
		color: var(--btn-content);
	}
	.toggle-all:disabled {
		opacity: 0.5;
		pointer-events: none;
	}
	.search:focus-within {
		box-shadow: inset 0 0 0 2px var(--primary);
	}
	input::-webkit-search-cancel-button,
	summary::-webkit-details-marker {
		display: none;
	}
	.filters,
	h2 {
		overflow-wrap: anywhere;
	}
	.groups {
		animation: fade-in var(--transition-duration) var(--transition-easing);
	}
	details + details {
		border-top: 1px solid var(--line-divider);
	}
	summary {
		cursor: pointer;
		list-style: none;
		margin-block: 0.15rem;
		padding: 0.9rem 0.75rem 0.9rem 0.15rem;
	}
	h2::before {
		content: "";
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		border: solid var(--btn-content);
		border-width: 0 2px 2px 0;
		transform: rotate(-45deg);
		margin: 0 0.25rem;
		transition: transform var(--transition-duration)
			var(--transition-easing);
	}
	details[open] h2::before {
		transform: translateY(-0.15rem) rotate(45deg);
	}
	ul {
		padding-bottom: 0.85rem;
	}
	@supports (interpolate-size: allow-keywords) and
		selector(details::details-content) {
		details::details-content {
			interpolate-size: allow-keywords;
			block-size: 0;
			overflow: clip;
			transition:
				block-size var(--transition-duration) var(--transition-easing),
				content-visibility var(--transition-duration) allow-discrete;
		}
		details[open]::details-content {
			block-size: auto;
		}
	}
	.entry {
		position: relative;
		display: flex;
		align-items: baseline;
		gap: 1rem;
		padding: 0.8rem 0.75rem 0.8rem 2rem;
		border-radius: 0.5rem;
		font-size: max(15px, 1.075rem);
	}
	.entry::before {
		content: "";
		position: absolute;
		left: 0.55rem;
		top: calc(0.8rem + 0.65em);
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: var(--meta-divider);
	}
	.entry:hover,
	.entry:focus-visible {
		background: var(--btn-plain-bg-hover);
	}
	.entry:hover::before,
	.entry:focus-visible::before {
		background: var(--primary);
	}
	.title {
		flex: 1;
		overflow-wrap: anywhere;
		text-wrap: balance;
		font-weight: 500;
	}
	time {
		font-size: max(12px, 0.9rem);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	a:focus-visible,
	button:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--btn-content);
		outline-offset: 2px;
	}
	@media (max-width: 40rem) {
		.views a {
			padding-inline: 0.8rem;
		}
		.entry {
			padding-inline: 0 1.5rem;
			gap: 0.5rem;
		}
		.entry::before {
			display: none;
		}
		summary {
			padding-right: 1.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.archive {
			--transition-duration: 0ms;
		}
		.archive .scale-animation::before,
		summary::before {
			transition: none;
		}
	}
</style>
