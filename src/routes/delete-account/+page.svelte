<script lang="ts">
	import PrivacyLink from '$lib/components/PrivacyLink.svelte';
	import { clearCache } from '$lib/client/staleCache';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import BrandMark from '$lib/components/BrandMark.svelte';
	import { companyName, supportEmail } from '$lib/legal';
	import type { ActionData, PageServerData } from './$types';

	let { data, form }: { data: PageServerData; form: ActionData } = $props();

	$effect(() => {
		if (data.deleted) clearCache();
	});
</script>

<svelte:head>
	<title>Body Ledger · Delete account</title>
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

		{#if data.deleted}
			<h1>Account deleted</h1>
			<p class="muted">Your account and everything you logged have been permanently removed.</p>
		{:else}
			<h1>Delete your account</h1>
			<p class="muted">
				This permanently removes your Body Ledger account from {companyName}, including your
				profile, composition and measurement entries, GLP-1 records, progress photos and API keys.
				It cannot be undone.
			</p>

			{#if data.email}
				<form method="post" use:enhance>
					<p class="muted">Signed in as {data.email}.</p>
					<label class="field">
						Password
						<input type="password" name="password" autocomplete="current-password" required />
					</label>
					<label class="confirm">
						<input type="checkbox" name="confirm" value="yes" required />
						Permanently delete my account and data
					</label>
					{#if form?.message}
						<p class="flash">{form.message}</p>
					{/if}
					<div class="auth-actions">
						<button class="primary-btn" type="submit">Delete account</button>
						<a class="ghost-btn" href={resolve('/')}>Cancel</a>
					</div>
				</form>
			{:else}
				<p class="muted">
					Sign in, then return to this page. If you have forgotten your password,
					<a href={resolve('/forgot-password')}>reset it</a> first.
				</p>
				<p class="muted">
					If you cannot sign in, email <a href="mailto:{supportEmail}">{supportEmail}</a> from the address
					on your account and ask us to delete it.
				</p>
				<div class="auth-actions">
					<a class="primary-btn" href={resolve('/login')}>Sign in</a>
				</div>
			{/if}
		{/if}
		<p class="muted footer-links"><PrivacyLink /></p>
	</section>
</div>

<style>
	.confirm {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.confirm input {
		width: auto;
	}

	.footer-links {
		margin-top: 16px;
	}
</style>
