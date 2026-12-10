<script lang="ts">
	import '../app.css';
	import { navigating, page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import tmdbLogo from '#lib/assets/tmdb.svg';
	import { appName } from '#lib/domain.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Library' },
		{ href: '/search', label: 'Search' }
	];
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<!-- Some pages wait on a source's API, so show that a page is on its way. -->
{#if navigating.to}
	<div class="loading" aria-hidden="true"></div>
{/if}

<header>
	<div class="bar">
		<a class="brand" href="/">
			<img src={favicon} alt="" width="24" height="24" />
			{appName}
		</a>
		<nav>
			{#each links as link (link.href)}
				<a href={link.href} aria-current={page.url.pathname === link.href ? 'page' : undefined}>
					{link.label}
				</a>
			{/each}
		</nav>
	</div>
</header>

<main>
	{@render children()}
</main>

<!-- TMDB's terms require its logo and this notice wherever its data is used. -->
<footer>
	<a href="https://www.themoviedb.org" title="The Movie Database (TMDB)">
		<img src={tmdbLogo} alt="TMDB" width="90" height="12" />
	</a>
	<p>This app uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p>
</footer>

<style>
	/* Stays at the top while scrolling, with content blurred behind it. */
	header {
		position: sticky;
		top: 0;
		z-index: 10;
		border-bottom: 1px solid var(--border);
		background: color-mix(in srgb, var(--bg) 80%, transparent);
		backdrop-filter: blur(12px);
	}

	.bar,
	main {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: 0 var(--space-6);
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 3.5rem;
	}

	.brand {
		display: flex;
		gap: var(--space-2);
		align-items: center;
		color: var(--text);
		font-family: var(--font-display);
		font-size: var(--text-lg);
		font-weight: 600;
	}

	nav {
		display: flex;
		gap: var(--space-1);
	}

	nav a {
		padding: var(--space-1) var(--space-3);
		border-radius: 999px;
		color: var(--text-muted);
		font-weight: 500;
		transition:
			color var(--transition),
			background var(--transition);
	}

	nav a:hover {
		color: var(--text);
		text-decoration: none;
	}

	nav a[aria-current='page'] {
		background: var(--accent-soft);
		color: var(--accent);
	}

	.brand:hover {
		text-decoration: none;
	}

	/* A sliding accent bar. It waits a moment before appearing, so quick
	   navigations don't flash it. */
	.loading {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 20;
		width: 30%;
		height: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--accent);
		opacity: 0;
		animation:
			appear 0s 150ms forwards,
			slide 1.2s 150ms ease-in-out infinite;
	}

	@keyframes appear {
		to {
			opacity: 1;
		}
	}

	@keyframes slide {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(340%);
		}
	}

	main {
		padding-top: var(--space-8);
		padding-bottom: var(--space-8);
	}

	/* Small and muted: it's required, but less prominent than the app itself. */
	footer {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-4);
		align-items: center;
		max-width: var(--page-width);
		margin: 0 auto;
		padding: var(--space-6);
		border-top: 1px solid var(--border);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	footer p {
		margin: 0;
	}
</style>
