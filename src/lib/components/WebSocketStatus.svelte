<script lang="ts">
	import { webSocketStatus } from '$lib/stores';
	import { reconnectWebSocket } from '$lib/websocket-client/client';

	const labels = {
		connected: 'Live updates: connected',
		connecting: 'Live updates: connecting',
		disconnected: 'Live updates: offline. Click to reconnect.'
	} as const;

	const label = $derived(labels[$webSocketStatus]);
</script>

<button
	type="button"
	class="status"
	data-status={$webSocketStatus}
	title={label}
	disabled={$webSocketStatus === 'connected'}
	onclick={reconnectWebSocket}
>
	<span class="dot" aria-hidden="true"></span>
	<span class="label" role="status">{label}</span>
</button>

<style lang="scss">
	.status {
		display: inline-flex;
		align-items: center;
		justify-content: center;

		/* a larger touch target around the small dot */
		width: var(--size-5);
		height: var(--size-5);
		padding: 0;

		background: transparent;
		border: 0;
		cursor: pointer;

		&:disabled {
			cursor: default;
		}
	}

	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background-color: var(--dot-color);
		opacity: 0.85;
	}

	[data-status='connected'] {
		--dot-color: var(--green-6);
	}

	[data-status='connecting'] {
		--dot-color: var(--yellow-6);

		.dot {
			animation: pulse 1.5s ease-in-out infinite;
		}
	}

	[data-status='disconnected'] {
		--dot-color: var(--red-7);
	}

	/* visible for screen readers only */
	.label {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	@keyframes pulse {
		50% {
			opacity: 0.3;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
		}
	}
</style>
