<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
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

<header>
	<div class="bar">
		<a class="brand" href="/">Media Tracker</a>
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
		color: var(--text);
		font-weight: 700;
		letter-spacing: -0.01em;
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

	main {
		padding-top: var(--space-8);
		padding-bottom: var(--space-8);
	}
</style>
