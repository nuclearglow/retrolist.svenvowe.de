// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLOSE_NOT_AUTHENTICATED, createConnection } from './connection.ts';

class FakeSocket {
	static all = [];
	readyState = 0;
	closed = false;
	listeners = {};
	constructor(url) {
		this.url = url;
		FakeSocket.all.push(this);
	}
	addEventListener(type, listener) {
		(this.listeners[type] ??= []).push(listener);
	}
	close() {
		this.closed = true;
		this.readyState = 3;
	}
	emit(type, event = {}) {
		if (type === 'open') this.readyState = 1;
		if (type === 'close') this.readyState = 3;
		(this.listeners[type] ?? []).forEach((listener) => listener(event));
	}
}

const setup = (extra = {}) => {
	FakeSocket.all = [];
	const timers = [];
	const calls = { messages: [], opens: [], sockets: [], statuses: [] };
	const connection = createConnection({
		url: () => 'wss://example.invalid/websocket',
		onMessage: (data) => calls.messages.push(data),
		onOpen: (reconnected) => calls.opens.push(reconnected),
		onSocketChange: (socket) => calls.sockets.push(socket === null ? null : 'socket'),
		onStatusChange: (status) => calls.statuses.push(status),
		createSocket: (url) => new FakeSocket(url),
		random: () => 1,
		setTimer: (callback, ms) => {
			const timer = { callback, ms, cleared: false };
			timers.push(timer);
			return timer;
		},
		clearTimer: (timer) => {
			timer.cleared = true;
		},
		...extra
	});
	const fire = () => {
		const timer = timers.find((entry) => !entry.cleared && !entry.fired);
		assert.ok(timer, 'a retry timer is expected');
		timer.fired = true;
		timer.callback();
		return timer;
	};
	return { connection, timers, calls, fire };
};

test('opens one socket and passes messages on', () => {
	const { connection, calls } = setup();
	connection.connect();
	connection.connect();
	assert.equal(FakeSocket.all.length, 1);
	FakeSocket.all[0].emit('open');
	FakeSocket.all[0].emit('message', { data: '{"type":"x"}' });
	assert.deepEqual(calls.messages, ['{"type":"x"}']);
	assert.deepEqual(calls.opens, [false]);
});

test('reconnects after a lost connection and reports it', () => {
	const { connection, calls, fire } = setup();
	connection.connect();
	FakeSocket.all[0].emit('open');
	FakeSocket.all[0].emit('close', { code: 1006 });
	assert.equal(calls.sockets.at(-1), null);
	fire();
	assert.equal(FakeSocket.all.length, 2);
	FakeSocket.all[1].emit('open');
	assert.deepEqual(calls.opens, [false, true]);
});

test('waiting time doubles up to the maximum and resets after an open', () => {
	const { connection, timers, fire } = setup({ minDelay: 1000, maxDelay: 4000 });
	connection.connect();
	const waits = [];
	for (let i = 0; i < 5; i++) {
		FakeSocket.all.at(-1).emit('close', { code: 1006 });
		waits.push(fire().ms);
	}
	assert.deepEqual(waits, [1000, 2000, 4000, 4000, 4000]);
	FakeSocket.all.at(-1).emit('open');
	FakeSocket.all.at(-1).emit('close', { code: 1006 });
	assert.equal(fire().ms, 1000);
	assert.ok(timers.length > 0);
});

test('no retry when the user is not logged in', () => {
	const { connection, timers } = setup();
	connection.connect();
	FakeSocket.all[0].emit('close', { code: CLOSE_NOT_AUTHENTICATED });
	assert.equal(timers.length, 0);
	// a new connect (for example after the login) works
	connection.connect();
	assert.equal(FakeSocket.all.length, 2);
});

test('disconnect closes the socket, stops the retry and ignores old events', () => {
	const { connection, timers, calls } = setup();
	connection.connect();
	const first = FakeSocket.all[0];
	first.emit('open');
	first.emit('close', { code: 1006 });
	assert.equal(timers.length, 1);
	connection.disconnect();
	assert.ok(timers[0].cleared);

	connection.connect();
	const second = FakeSocket.all[1];
	connection.disconnect();
	assert.ok(second.closed);
	second.emit('message', { data: 'late' });
	second.emit('close', { code: 1006 });
	assert.deepEqual(calls.messages, []);
	assert.equal(timers.length, 1, 'no new retry after disconnect');
});

test('reconnectNow skips the waiting time and does nothing for a live socket', () => {
	const { connection, timers } = setup();
	connection.connect();
	FakeSocket.all[0].emit('open');
	connection.reconnectNow();
	assert.equal(FakeSocket.all.length, 1);
	FakeSocket.all[0].emit('close', { code: 1006 });
	assert.equal(timers.length, 1);
	connection.reconnectNow();
	assert.equal(FakeSocket.all.length, 2);
	assert.ok(timers[0].cleared);
});

test('a failing createSocket schedules a retry', () => {
	let fail = true;
	const { connection, timers, fire } = setup({
		createSocket: (url) => {
			if (fail) throw new Error('no network');
			return new FakeSocket(url);
		}
	});
	connection.connect();
	assert.equal(timers.length, 1);
	fail = false;
	fire();
	assert.equal(FakeSocket.all.length, 1);
});

test('status: connecting, connected, then connecting after the first drop', () => {
	const { connection, calls, fire } = setup();
	connection.connect();
	assert.deepEqual(calls.statuses, ['connecting']);
	FakeSocket.all[0].emit('open');
	assert.deepEqual(calls.statuses, ['connecting', 'connected']);
	FakeSocket.all[0].emit('close', { code: 1006 });
	assert.deepEqual(calls.statuses, ['connecting', 'connected', 'connecting']);
	fire();
	FakeSocket.all[1].emit('open');
	assert.equal(calls.statuses.at(-1), 'connected');
});

test('status: disconnected after two failed attempts in a row, no flicker, connected on open', () => {
	const { connection, calls, fire } = setup();
	connection.connect();
	FakeSocket.all[0].emit('close', { code: 1006 });
	assert.equal(calls.statuses.at(-1), 'connecting');
	fire();
	FakeSocket.all[1].emit('close', { code: 1006 });
	assert.equal(calls.statuses.at(-1), 'disconnected');
	const before = calls.statuses.length;
	fire();
	FakeSocket.all[2].emit('close', { code: 1006 });
	assert.equal(calls.statuses.length, before, 'stays disconnected while it retries');
	fire();
	FakeSocket.all[3].emit('open');
	assert.equal(calls.statuses.at(-1), 'connected');
});

test('status: disconnected when not logged in and after disconnect', () => {
	const { connection, calls } = setup();
	connection.connect();
	FakeSocket.all[0].emit('close', { code: CLOSE_NOT_AUTHENTICATED });
	assert.equal(calls.statuses.at(-1), 'disconnected');
	connection.connect();
	FakeSocket.all[1].emit('open');
	assert.equal(calls.statuses.at(-1), 'connected');
	connection.disconnect();
	assert.equal(calls.statuses.at(-1), 'disconnected');
});
