<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, fly } from 'svelte/transition';
	import PrivacyPolicy from '$lib/components/PrivacyPolicy.svelte';
	import { privacyUpdatedOn } from '$lib/legal';

	let { class: className = '' }: { class?: string } = $props();

	let open = $state(false);
	let duration = $derived(prefersReducedMotion.current ? 0 : 220);
	const titleId = $props.id();

	// Following a link inside the policy should not leave it covering the next page.
	beforeNavigate(() => {
		open = false;
	});

	// A real link, so it still works without JavaScript or when opened in a new tab.
	function show(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		open = true;
	}

	function showModal(dialog: HTMLDialogElement) {
		const opener = document.activeElement;
		dialog.showModal();
		const overflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		return () => {
			document.documentElement.style.overflow = overflow;
			dialog.close();
			// Hand focus back once the dialog is gone, unless the page changed.
			setTimeout(() => {
				if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
			});
		};
	}
</script>

<a class={className} href={resolve('/privacy')} aria-haspopup="dialog" onclick={show}>
	Privacy policy
</a>

{#if open}
	<!-- The dialog fills the screen and draws its own scrim, so both can animate out. -->
	<dialog
		aria-labelledby={titleId}
		{@attach showModal}
		transition:fade={{ duration }}
		oncancel={(event) => {
			event.preventDefault();
			open = false;
		}}
		onclick={(event) => {
			if (event.target === event.currentTarget) open = false;
		}}
	>
		<div class="card panel" transition:fly={{ y: 32, duration }}>
			<header>
				<div>
					<h2 id={titleId}>Privacy policy</h2>
					<p class="muted">Last updated {privacyUpdatedOn}</p>
				</div>
				<button class="ghost-btn" type="button" onclick={() => (open = false)}>Close</button>
			</header>
			<div class="scroller">
				<PrivacyPolicy />
			</div>
			<footer>
				<a href={resolve('/privacy')}>Open the full page</a>
			</footer>
		</div>
	</dialog>
{/if}

<style>
	dialog {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 12px;
		border: 0;
		display: grid;
		place-items: center;
		background: rgba(0, 0, 0, 0.65);
		color: var(--ink);
		font-size: 1rem;
		text-align: left;
	}

	dialog::backdrop {
		background: transparent;
	}

	.panel {
		display: flex;
		flex-direction: column;
		width: min(640px, 100%);
		max-height: min(calc(100dvh - 24px), 760px);
	}

	header {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 16px;
	}

	h2 {
		margin: 0;
	}

	.scroller {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		margin: 12px 0;
		border-block: 1px solid var(--line);
	}

	footer a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
