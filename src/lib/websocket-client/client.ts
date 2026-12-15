import { browser } from '$app/environment';
import { invalidate, invalidateAll } from '$app/navigation';
import { webSocketClient, webSocketStatus } from '$lib/stores';
import { isWebSocketMessage } from '$lib/util';
import { createConnection } from './connection';

const connection = browser
	? createConnection({
			url: () => {
				const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
				return `${protocol}//${window.location.host}/websocket`;
			},
			onSocketChange: (socket) => webSocketClient.set(socket as WebSocket | null),
			onStatusChange: (status) => webSocketStatus.set(status),
			onOpen: (reconnected) => {
				// Updates can be missed while the socket was down. Load the data again.
				if (reconnected) void invalidateAll();
			},
			onMessage: async (data) => {
				try {
					const message = JSON.parse(data);
					if (!isWebSocketMessage(message)) return;

					if (message.type === 'list-updated') {
						await invalidate(`/list/${message.uuid}/`);
						await invalidateAll();
					} else if (message.type === 'lists-updated') {
						await invalidate('/');
						await invalidateAll();
					}
				} catch (error) {
					console.error('[websocket] error parsing message', error);
				}
			}
		})
	: null;

/** The login pages have no session. The server closes the socket there. */
const isAuthPage = () => window.location.pathname.startsWith('/auth');

/** Connect when the user is logged in. Safe to call more than once. */
export const startWebSocket = () => {
	if (isAuthPage()) {
		connection?.disconnect();
		return;
	}
	connection?.connect();
};

/** Connect again at once, for example when the browser tab is visible again. */
export const reconnectWebSocket = () => {
	if (!isAuthPage()) connection?.reconnectNow();
};

export const stopWebSocket = () => connection?.disconnect();
