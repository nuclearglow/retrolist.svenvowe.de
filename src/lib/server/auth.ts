import { dev } from '$app/environment';
import prisma from '$lib/prisma';
import { hash, verify } from '@node-rs/argon2';
import type { Cookies } from '@sveltejs/kit';
import { randomBytes, randomInt } from 'node:crypto';

/*
 * Sessions and passwords. The cookie, the session table and the password hashes keep the format of
 * lucia 3 and oslo, so that accounts and sessions stay valid.
 */

export const SESSION_COOKIE = 'auth_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const ID_CHARACTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export type SessionUser = { id: string; email: string };
export type Session = { id: string; userId: string; expiresAt: Date };

/** A random id from a cryptographic source. */
export function generateId(length: number) {
	let id = '';
	for (let i = 0; i < length; i++) {
		id += ID_CHARACTERS[randomInt(ID_CHARACTERS.length)];
	}
	return id;
}

// The stored hashes are of the base64 text of the password.
const encodePassword = (password: string) => Buffer.from(password).toString('base64');

export function hashPassword(password: string) {
	// The default is Argon2id with the same cost as the stored hashes.
	return hash(encodePassword(password), { salt: randomBytes(16) });
}

export function verifyPassword(passwordHash: string, password: string) {
	return verify(passwordHash, encodePassword(password));
}

export async function createSession(userId: string): Promise<Session> {
	return prisma.session.create({
		data: { id: generateId(40), userId, expiresAt: new Date(Date.now() + SESSION_MS) }
	});
}

export async function invalidateSession(id: string) {
	// No error if the session is gone already.
	await prisma.session.deleteMany({ where: { id } });
}

/**
 * Returns the session and its user, or null for both. `renewed` is true if the session got a new
 * expiry date. Then the caller must send the cookie again.
 */
export async function validateSession(id: string) {
	const found = await prisma.session.findUnique({
		where: { id },
		include: { user: { select: { id: true, email: true } } }
	});
	const none = { session: null, user: null, renewed: false };
	if (!found) {
		return none;
	}
	const { user, ...session } = found;
	const left = session.expiresAt.getTime() - Date.now();
	if (left <= 0) {
		await invalidateSession(id);
		return none;
	}
	const renewed = left < SESSION_MS / 2;
	if (renewed) {
		session.expiresAt = new Date(Date.now() + SESSION_MS);
		await prisma.session.updateMany({ where: { id }, data: { expiresAt: session.expiresAt } });
	}
	return { session, user, renewed };
}

const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: !dev } as const;

export function setSessionCookie(cookies: Cookies, id: string) {
	cookies.set(SESSION_COOKIE, id, { ...cookieOptions, maxAge: SESSION_MS / 1000 });
}

export function deleteSessionCookie(cookies: Cookies) {
	cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
}

/** Reads the session id from a Cookie header, for requests that SvelteKit does not handle. */
export function readSessionCookie(cookieHeader: string) {
	for (const part of cookieHeader.split(';')) {
		const [name, ...value] = part.split('=');
		if (name.trim() === SESSION_COOKIE) {
			return value.join('=').trim() || null;
		}
	}
	return null;
}
