<script lang="ts">
	import { resolve } from '$app/paths';
	import PrivacyPolicy from '$lib/components/PrivacyPolicy.svelte';
	import { companyName, privacyUpdatedOn } from '$lib/legal';
</script>

<svelte:head>
	<title>Body Ledger · Privacy policy</title>
</svelte:head>

<main class="policy">
	<article class="card">
		<h1>Privacy policy</h1>
		<p class="muted">Body Ledger · {companyName} · Last updated {privacyUpdatedOn}</p>
		<PrivacyPolicy />
		<p><a href={resolve('/')}>Back to Body Ledger</a></p>
	</article>
</main>

<style>
	.policy {
		width: min(760px, calc(100% - 24px));
		margin: 0 auto;
		padding: 24px 0 48px;
	}

	a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
