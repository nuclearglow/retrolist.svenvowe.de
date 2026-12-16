import { building } from '$app/environment';
import {
	SESSION_COOKIE,
	readSessionCookie,
	setSessionCookie,
	validateSession
} from '$lib/server/auth';
import { WebSocketSymbol, type ExtendedGlobal } from '$lib/websocket/types';
import { redirect, type Handle, type HandleServerError, type ServerInit } from '@sveltejs/kit';
import { isUndefined } from 'lodash-es';

let wssInitialized = false;

const startupWebsocketServer = () => {
	if (wssInitialized) return;

	console.log('[wss] initializing...');
	const wss = (globalThis as ExtendedGlobal)[WebSocketSymbol];

	if (wss !== undefined) {
		wss.users ??= {};

		wss.on('connection', async (ws, request) => {
			// authenticate the incoming websocket request
			if (isUndefined(request.headers?.cookie)) {
				ws.close(1008, 'User not authenticated');
				return;
			}

			const sessionId = readSessionCookie(request.headers.cookie);

			if (!sessionId) {
				ws.close(1008, 'User not authenticated');
				return;
			}

			const { user } = await validateSession(sessionId);

			if (!user) {
				ws.close(1008, 'User not authenticated');
				return;
			}

			console.log(`[wss] client connected: ${user.email}`);

			// store the websocket client identified by the user email
			wss.users[user.email] ??= new Set();
			if (!wss.users[user.email].has(ws)) {
				wss.users[user.email].add(ws);
			}

			ws.on('close', () => {
				console.log(`[wss] client disconnected (${ws.socketId})`);
			});
		});

		wssInitialized = true;
	}
};

// The production server creates the socket server before this hook. Then a client that connects
// before the first page request gets updates too.
export const init: ServerInit = () => startupWebsocketServer();

/**
 * Handles the incoming request and performs session validation.
 * @param event - The incoming request event.
 * @param resolve - The function to resolve the request.
 * @returns A promise that resolves the request with updated event locals.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const sessionId = event.cookies.get(SESSION_COOKIE);
	if (!sessionId) {
		event.locals.user = null;
		event.locals.session = null;
		// Unknown addresses (scanners) still get status 404.
		if (event.route.id && event.route.id !== '/auth/login') {
			throw redirect(303, '/auth/login');
		}
		return resolve(event);
	}

	const { session, user, renewed } = await validateSession(sessionId);

	if (session && renewed) {
		setSessionCookie(event.cookies, session.id);
	}

	if (!session && event.url.pathname !== '/auth/login') {
		throw redirect(302, '/auth/login');
	}

	event.locals.user = user;
	event.locals.session = session;

	// The dev and preview servers create the socket server after `init`.
	startupWebsocketServer();

	// Skip WebSocket server when pre-rendering pages
	if (!building) {
		const wss = (globalThis as ExtendedGlobal)[WebSocketSymbol];
		if (wss !== undefined) {
			event.locals.wss = wss;
		}
	}

	return resolve(event);
};

/**
 * Logs unexpected errors as one line with the stack.
 * Requests for unknown paths (scanners) get status 404 and are not logged.
 */
export const handleError: HandleServerError = ({ error, event }) => {
	if ((error as { status?: number } | null)?.status === 404) {
		return { message: 'Not found' };
	}

	console.error(`${event.request.method} ${event.url.pathname}`, error);

	return { message: 'Internal Error' };
};
