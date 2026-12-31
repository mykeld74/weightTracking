<script lang="ts">
	import { clearCache } from '$lib/client/staleCache';
	import BrandMark from '$lib/components/BrandMark.svelte';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	$effect(() => clearCache());
</script>

<svelte:head>
	<title>Body Ledger · Access paused</title>
</svelte:head>

<div class="auth-shell">
	<section class="card auth-card">
		<div class="brand">
			<BrandMark />
			<span class="brand-copy">
				<small>Personal log</small>
				<strong>Body Ledger</strong>
			</span>
		</div>
		<h1>Access paused</h1>
		<p class="muted">
			{data.name}, access for <strong>{data.email}</strong> is currently turned off. An administrator
			can restore it.
		</p>
		<div class="auth-actions">
			<form method="post" action="/logout">
				<button class="ghost-btn" type="submit">Sign out</button>
			</form>
		</div>
	</section>
</div>

<style>
	.muted strong {
		color: var(--ink);
		font-weight: 600;
	}
</style>
