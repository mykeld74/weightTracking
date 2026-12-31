<script lang="ts">
	import PrivacyLink from '$lib/components/PrivacyLink.svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import BrandMark from '$lib/components/BrandMark.svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Body Ledger · Create account</title>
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

		{#if form?.sentTo}
			<h1>Check your email</h1>
			<p class="muted">
				If <strong>{form.sentTo}</strong> is new to Body Ledger, we have sent it a confirmation link.
				It expires in one hour. If you already have an account, sign in or reset your password.
			</p>
			<p class="muted">
				Don’t see it? <strong>Check your spam or junk folder.</strong>
			</p>
			<div class="auth-actions">
				<a class="primary-btn" href={resolve('/login')}>Back to sign in</a>
			</div>
		{:else}
			<h1>Create account</h1>
			<p class="muted">You must be 18 or older.</p>
			<form method="post" use:enhance>
				<label class="field">
					Name
					<input name="name" autocomplete="name" required />
				</label>
				<label class="field">
					Email
					<input type="email" name="email" autocomplete="email" required />
				</label>
				<label class="field">
					Password
					<input
						type="password"
						name="password"
						autocomplete="new-password"
						minlength="8"
						required
					/>
				</label>
				{#if form?.message}
					<p class="flash">{form.message}</p>
				{/if}
				<div class="auth-actions">
					<button class="primary-btn" type="submit">Create account</button>
					<a class="ghost-btn" href={resolve('/login')}>Back to sign in</a>
				</div>
			</form>
		{/if}
		<p class="muted legal-link"><PrivacyLink /></p>
	</section>
</div>
