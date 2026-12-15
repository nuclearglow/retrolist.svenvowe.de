import { writable } from 'svelte/store';
import { RETROLIST_SUBTITLE, RETROLIST_TITLE } from './config';
import type { ConnectionStatus } from './websocket-client/connection';

export const currentTitle = writable(RETROLIST_TITLE);
export const currentSubtitle = writable(RETROLIST_SUBTITLE);

export const webSocketClient = writable<WebSocket | null>(null);

/** Starts as connecting, so the server-rendered page does not show a red dot. */
export const webSocketStatus = writable<ConnectionStatus>('connecting');
