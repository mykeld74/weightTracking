<script lang="ts">
	import PrivacyLink from '$lib/components/PrivacyLink.svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ProfileBodyForm from '$lib/components/ProfileBodyForm.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let profileKey = $derived(
		`${data.profile.birthday ?? ''}:${data.profile.heightInches ?? ''}:${data.profile.gender ?? ''}:${data.profile.targetWeight ?? ''}`
	);

	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	async function copyKey(value: string) {
		await navigator.clipboard.writeText(value);
		copied = true;
		clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), 1500);
	}
</script>

<svelte:head>
	<title>Body Ledger · Profile</title>
</svelte:head>

<div class="page-grid">
	<section class="card">
		<div class="section-head">
			<div>
				<h2>Body profile</h2>
				<p>
					Birthday, height, and sex power automatic BMI and BMR. Target weight drives goal progress
					on Composition.
				</p>
			</div>
		</div>
		{#if form?.profileMessage}
			<p class={['flash', { ok: Boolean(form.success) }]}>{form.profileMessage}</p>
		{/if}
		{#key profileKey}
			<ProfileBodyForm
				birthday={data.profile.birthday}
				heightInches={data.profile.heightInches}
				gender={data.profile.gender}
				targetWeight={data.profile.targetWeight}
				message={form?.profileMessage && form?.success ? form.profileMessage : ''}
			/>
		{/key}
	</section>

	<section class="card">
		<div class="section-head">
			<div>
				<h2>Change password</h2>
				<p>This signs you out on other devices.</p>
			</div>
		</div>
		{#if form?.passwordMessage}
			<p class={['flash', { ok: Boolean(form.success) }]}>{form.passwordMessage}</p>
		{/if}
		<form class="password-form" method="post" action="?/changePassword" use:enhance>
			<label class="field">
				Current password
				<input type="password" name="currentPassword" autocomplete="current-password" required />
			</label>
			<label class="field">
				New password
				<input
					type="password"
					name="newPassword"
					autocomplete="new-password"
					minlength="8"
					required
				/>
			</label>
			<label class="field">
				Confirm new password
				<input type="password" name="confirm" autocomplete="new-password" minlength="8" required />
			</label>
			<div class="auth-actions">
				<button class="primary-btn" type="submit">Update password</button>
			</div>
		</form>
	</section>

	<section class="card">
		<div class="section-head">
			<div>
				<h2>Privacy and account</h2>
				<p>Read how your data is handled, or permanently delete your account and data.</p>
			</div>
		</div>
		<div class="account-links">
			<PrivacyLink class="ghost-btn" />
			<a class="danger-btn" href={resolve('/delete-account')}>Delete account</a>
		</div>
	</section>

	{#if data.canUseApi}
		<section class="card">
			<div class="section-head">
				<div>
					<h2>API access</h2>
					<p>
						Create a read-only key to pull your composition, measurements, GLP-1 and photo dates as
						JSON. Keys can't change anything.
					</p>
				</div>
			</div>
			{#if form?.apiKeyMessage}
				<p class={['flash', { ok: Boolean(form.success) }]}>{form.apiKeyMessage}</p>
			{/if}
			<form class="key-form" method="post" action="?/createApiKey" use:enhance>
				<label class="field">
					Key name
					<input type="text" name="name" placeholder="e.g. Home script" maxlength="60" />
				</label>
				<div class="auth-actions">
					<button class="primary-btn" type="submit">Create key</button>
				</div>
			</form>

			<div class="api-usage">
				{#if form?.newApiKey}
					{@const newApiKey = form.newApiKey}
					<div class="key-row">
						<input
							class="key-input"
							type="text"
							readonly
							value={newApiKey}
							aria-label="New API key"
							onfocus={(event) => event.currentTarget.select()}
						/>
						<button class="ghost-btn" type="button" onclick={() => copyKey(newApiKey)}>
							{copied ? 'Copied' : 'Copy'}
						</button>
					</div>
					<pre><code>curl -H "Authorization: Bearer {newApiKey}" {data.reviewUrl}</code></pre>
				{:else}
					<p class="muted">Endpoint: <code>{data.reviewUrl}</code></p>
				{/if}
				<p class="muted">
					Add <code>?from=YYYY-MM-DD&amp;to=YYYY-MM-DD</code> to narrow the range.
				</p>
			</div>

			{#if data.apiKeys.length}
				<ul class="key-list">
					{#each data.apiKeys as apiKey (apiKey.id)}
						<li>
							<div>
								<strong>{apiKey.name}</strong>
								<code>{apiKey.tokenPrefix}…</code>
								<p class="muted">
									Created {apiKey.createdAt.toLocaleDateString()} ·
									{apiKey.lastUsedAt
										? `Last used ${apiKey.lastUsedAt.toLocaleDateString()}`
										: 'Never used'}
								</p>
							</div>
							<form method="post" action="?/revokeApiKey" use:enhance>
								<input type="hidden" name="id" value={apiKey.id} />
								<button class="danger-btn" type="submit">Revoke</button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted">No keys yet.</p>
			{/if}
		</section>
	{/if}
</div>

<style>
	.account-links {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 16px;
	}

	.account-links > :global(a) {
		text-decoration: none;
	}

	.password-form,
	.key-form {
		display: grid;
		gap: 12px;
		max-width: 420px;
	}

	.api-usage {
		display: grid;
		gap: 8px;
		margin: 16px 0;
	}

	.key-row {
		display: flex;
		gap: 8px;
	}

	.key-input,
	code,
	pre {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	}

	pre {
		margin: 0;
		padding: 10px 12px;
		overflow-x: auto;
		border: 1px solid var(--line);
		border-radius: 12px;
		font-size: 0.85rem;
	}

	.key-list {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.key-list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-top: 10px;
		border-top: 1px solid var(--line);
	}
</style>
