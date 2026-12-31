<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque/opsz.css';
	import '@fontsource-variable/figtree';
	import '../app.css';
	import { asset } from '$app/paths';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" href={asset('/favicon.png')} />
	<link rel="apple-touch-icon" href={asset('/icons/apple-touch-icon.png')} />
	<link rel="manifest" href={asset('/manifest.webmanifest')} />
</svelte:head>

{@render children()}
