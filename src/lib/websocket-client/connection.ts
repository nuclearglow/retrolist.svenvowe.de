/**
 * WebSocket connection with automatic reconnect.
 * This file has no SvelteKit imports, so a test can run it with a fake socket.
 */

/** Close code of the server for a user who is not logged in. No retry in this case. */
export const CLOSE_NOT_AUTHENTICATED = 1008;

const READY_STATE_CONNECTING = 0;
const READY_STATE_OPEN = 1;

export type SocketLike = Pick<WebSocket, 'readyState' | 'close' | 'addEventListener'>;

export type ConnectionOptions = {
	url: () => string;
	onMessage: (data: string) => void;
	/** Called on each open. `reconnected` is true when the socket was open before. */
	onOpen?: (reconnected: boolean) => void;
	/** Called with the current socket, or null when there is none. */
	onSocketChange?: (socket: SocketLike | null) => void;
	createSocket?: (url: string) => SocketLike;
	minDelay?: number;
	maxDelay?: number;
	random?: () => number;
	setTimer?: (callback: () => void, ms: number) => unknown;
	clearTimer?: (timer: unknown) => void;
};

export const createConnection = (options: ConnectionOptions) => {
	const {
		url,
		onMessage,
		onOpen,
		onSocketChange,
		createSocket = (target: string) => new WebSocket(target),
		minDelay = 1000,
		maxDelay = 30000,
		random = Math.random,
		setTimer = (callback: () => void, ms: number) => setTimeout(callback, ms),
		clearTimer = (timer: unknown) => clearTimeout(timer as ReturnType<typeof setTimeout>)
	} = options;

	let socket: SocketLike | null = null;
	let retryTimer: unknown = null;
	let delay = minDelay;
	let hasOpened = false;

	const clearRetry = () => {
		if (retryTimer === null) return;
		clearTimer(retryTimer);
		retryTimer = null;
	};

	const isActive = () =>
		socket !== null &&
		(socket.readyState === READY_STATE_CONNECTING || socket.readyState === READY_STATE_OPEN);

	const scheduleRetry = () => {
		if (retryTimer !== null) return;
		// wait between half of the delay and the full delay, then double the delay
		const wait = delay / 2 + (random() * delay) / 2;
		delay = Math.min(maxDelay, delay * 2);
		retryTimer = setTimer(() => {
			retryTimer = null;
			connect();
		}, wait);
	};

	const connect = () => {
		if (isActive()) return;
		clearRetry();

		let current: SocketLike;
		try {
			current = createSocket(url());
		} catch {
			scheduleRetry();
			return;
		}
		socket = current;
		onSocketChange?.(current);

		current.addEventListener('open', () => {
			if (socket !== current) return;
			delay = minDelay;
			const reconnected = hasOpened;
			hasOpened = true;
			onOpen?.(reconnected);
		});

		current.addEventListener('message', (event) => {
			if (socket !== current) return;
			onMessage(String((event as MessageEvent).data));
		});

		current.addEventListener('close', (event) => {
			// ignore events of a socket that was replaced or closed on purpose
			if (socket !== current) return;
			socket = null;
			onSocketChange?.(null);
			if ((event as CloseEvent).code === CLOSE_NOT_AUTHENTICATED) return;
			scheduleRetry();
		});
	};

	/** Close the socket and stop all retries. */
	const disconnect = () => {
		clearRetry();
		const current = socket;
		socket = null;
		delay = minDelay;
		if (current !== null) {
			onSocketChange?.(null);
			current.close();
		}
	};

	/** Connect now when there is no socket, and skip the waiting time. */
	const reconnectNow = () => {
		if (isActive()) return;
		delay = minDelay;
		connect();
	};

	return { connect, disconnect, reconnectNow };
};
