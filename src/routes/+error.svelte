<script lang="ts">
	// Shown inside the layout when a page fails to load, e.g. an unknown work.
	import { page } from '$app/state';
	import { appName } from '#lib/domain.ts';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Not found' : 'Error'} · {appName}</title>
</svelte:head>

<div class="problem card">
	<p class="status">{page.status}</p>
	<h1>{notFound ? 'Not found' : 'Something went wrong'}</h1>
	{#if page.error?.message}
		<p class="message">{page.error.message}</p>
	{/if}
	<a class="button" href="/">Back to library</a>
</div>

<style>
	.problem {
		max-width: 28rem;
		margin: var(--space-8) auto;
		text-align: center;
	}

	.status {
		margin: 0;
		color: var(--accent);
		font-size: var(--text-sm);
		font-weight: 700;
		letter-spacing: 0.06em;
	}

	h1 {
		font-size: var(--text-xl);
	}

	.message {
		margin: 0 0 var(--space-6);
		color: var(--text-muted);
	}
</style>
