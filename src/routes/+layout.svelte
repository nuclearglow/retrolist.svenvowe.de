<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import Footer from '$lib/components/Footer.svelte';
	import Header from '$lib/components/Header.svelte';
	import Transition from '$lib/components/Transition.svelte';
	import '@fontsource/mr-dafoe';
	import '@fontsource/titillium-web';
	import 'open-props/buttons';
	import 'open-props/style';

	import Background from '$lib/3d/components/Background.svelte';
	import { reconnectWebSocket, startWebSocket, stopWebSocket } from '$lib/websocket-client/client';
	import { onMount, type Snippet } from 'svelte';
	import '../styles/_reset.css';
	import '../styles/animations.css';
	import '../styles/app.scss';
	import '../styles/terminal.css';

	let { children }: { children: Snippet } = $props();

	// The socket stays open on all pages, also after a page was loaded directly.
	afterNavigate(() => startWebSocket());

	onMount(() => {
		const reconnect = () => {
			if (document.visibilityState === 'visible') reconnectWebSocket();
		};
		document.addEventListener('visibilitychange', reconnect);
		window.addEventListener('online', reconnect);

		return () => {
			document.removeEventListener('visibilitychange', reconnect);
			window.removeEventListener('online', reconnect);
			stopWebSocket();
		};
	});
</script>

<div class="layout">
	<Header />

	<main>
		<Transition>
			{@render children()}
		</Transition>
	</main>

	<Footer />

	<Background />
</div>

<style lang="scss">
	.layout {
		width: 100vw;
		height: 100dvh;

		/* grid container settings */
		display: grid;
		grid-template-columns: 1fr;
		grid-template-rows: calc(var(--header-height) + var(--header-subtitle-height)) auto var(
				--footer-height
			);
		grid-template-areas:
			'header'
			'main'
			'footer';

		background-color: transparent;
		border: 0;
	}

	main {
		grid-area: main;

		overflow-x: hidden;
		overflow-y: scroll;
		padding: 0 var(--size-6);

		&::-webkit-scrollbar {
			display: none;
		}
	}
</style>
