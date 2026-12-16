/*
 * Attacks on the access checks of a running app. WARNING: deletes all data in the database.
 * 1. Start a test database and run `prisma migrate deploy` on it.
 * 2. Start the app with DATABASE_URL set to it and ADMIN_USER_EMAIL=admin@example.test.
 * 3. TEST_DATABASE_URL=... node tests/access.mjs http://localhost:5173
 */
import { PrismaClient } from '@prisma/client';
import { Argon2id } from 'oslo/password';

const base = process.argv[2];
const url = process.env.TEST_DATABASE_URL;
if (!base || !url) {
	console.error('Usage: TEST_DATABASE_URL=... node tests/access.mjs <base url>');
	process.exit(2);
}
const db = new PrismaClient({ datasources: { db: { url } } });
const seed = async () => {
	await db.user.deleteMany();
	for (const [id, email] of [
		['userA', 'admin@example.test'],
		['userB', 'other@example.test']
	]) {
		await db.user.create({
			data: {
				id,
				email,
				password: await new Argon2id().hash(Buffer.from('test-password').toString('base64'))
			}
		});
	}
	for (const [u, l, i] of [
		['userA', 'aaaaaaaa', 'a1a1a1a1'],
		['userB', 'bbbbbbbb', 'b1b1b1b1']
	]) {
		const uuid = l + '-0000-4000-8000-000000000000';
		await db.list.create({ data: { uuid, userId: u, title: 'List ' + u, subtitle: 'sub' } });
		await db.item.create({
			data: { uuid: i + '-0000-4000-8000-000000000000', title: 'Item ' + u, list_uuid: uuid }
		});
	}
};
const L = (c) => c.repeat(8) + '-0000-4000-8000-000000000000';
const listA = L('a'),
	listB = L('b'),
	itemB = 'b1b1b1b1-0000-4000-8000-000000000000';
const post = (path, body, cookie) =>
	fetch(base + path, {
		method: 'POST',
		redirect: 'manual',
		headers: {
			origin: base,
			accept: 'application/json',
			'x-sveltekit-action': 'true',
			'content-type': 'application/x-www-form-urlencoded',
			...(cookie && { cookie })
		},
		body: new URLSearchParams(body)
	});
const get = (path, cookie) =>
	fetch(base + path, { redirect: 'manual', headers: cookie ? { cookie } : {} });
const login = async (email) =>
	(await post('/auth/login', { email, password: 'test-password' })).headers
		.get('set-cookie')
		?.split(';')[0];
let bad = 0;
const check = (name, ok) => {
	if (!ok) bad++;
	console.log((ok ? 'safe  ' : 'OPEN  ') + name);
};
const state = async () =>
	JSON.stringify([
		await db.user.count(),
		await db.list.findMany({ select: { uuid: true, title: true } }),
		await db.item.findMany({ select: { uuid: true, title: true, done: true, list_uuid: true } })
	]);
await seed();
const a = await login('admin@example.test'),
	bC = await login('other@example.test');
if (!a || !bC) throw new Error('login failed');
for (let [who, cookie] of [
	['anonymous', undefined],
	['other user', a]
]) {
	const attacks = [
		['create item in B list', () => post('/item/create', { listUuid: listB, title: 'x' }, cookie)],
		[
			'update B item',
			() => post('/item/' + itemB + '?/update', { title: 'x', quantity: '2' }, cookie)
		],
		['toggle B item', () => post('/item/' + itemB + '?/toggleDone', { done: 'true' }, cookie)],
		['delete B item', () => post('/item/' + itemB + '?/delete', {}, cookie)],
		[
			'edit B list',
			() => post('/list/' + listB + '/edit?/update', { title: 'x', subtitle: 'x' }, cookie)
		],
		['delete B list', () => post('/list/' + listB + '?/delete', {}, cookie)]
	];
	for (const [name, run] of attacks) {
		await seed();
		const c = who === 'anonymous' ? undefined : await login('admin@example.test');
		const before = await state();
		cookie = c;
		await run();
		check(who + ': ' + name, before === (await state()));
	}
	await seed();
	const c = who === 'anonymous' ? undefined : await login('admin@example.test');
	for (const p of [
		'/list/' + listB,
		'/list/' + listB + '/edit',
		'/list/' + listB + '/__data.json'
	]) {
		const r = await get(p, c);
		check(
			who + ': read ' + p.replace(listB, 'B'),
			!(await r.text()).includes('Item userB') &&
				!(await (await get(p, c)).text()).includes('List userB')
		);
	}
}
for (const [who, email] of [
	['anonymous', null],
	['normal user', 'other@example.test']
]) {
	await seed();
	const c = email ? await login(email) : undefined;
	await post('/auth/register', { email: 'intruder@example.test', password: 'x-password' }, c);
	check(who + ': register an account', (await db.user.count()) === 2);
}
/* The owner and the admin must still be able to work. */
await seed();
const b = await login('other@example.test'),
	adm = await login('admin@example.test');
await post('/item/create', { listUuid: listB, title: 'mine' }, b);
check('owner: create item', (await db.item.count({ where: { title: 'mine' } })) === 1);
await post('/item/' + itemB + '?/update', { title: 'new', quantity: '3' }, b);
await post('/item/' + itemB + '?/toggleDone', { done: 'true' }, b);
const it = await db.item.findUnique({ where: { uuid: itemB } });
check('owner: update and toggle item', it.title === 'new' && it.done);
await post('/list/' + listB + '/edit?/update', { title: 'T2', subtitle: 's2' }, b);
check('owner: edit list', (await db.list.findUnique({ where: { uuid: listB } })).title === 'T2');
check('owner: read list', (await (await get('/list/' + listB, b)).text()).includes('T2'));
await post('/item/' + itemB + '?/delete', {}, b);
check('owner: delete item', !(await db.item.findUnique({ where: { uuid: itemB } })));
await post('/list/' + listB + '?/delete', {}, b);
check('owner: delete list', !(await db.list.findUnique({ where: { uuid: listB } })));
await post('/list/create', { title: 'n', subtitle: 'n' }, b);
check(
	'owner: create list',
	(await db.list.count({ where: { title: 'n', userId: 'userB' } })) === 1
);
await post('/auth/register', { email: 'new@example.test', password: 'x-password' }, adm);
check(
	'admin: register an account',
	!!(await db.user.findUnique({ where: { email: 'new@example.test' } }))
);
check('anonymous: login page loads', (await get('/auth/login')).status === 200);
console.log(bad + ' failed');
await db.$disconnect();
process.exit(bad ? 1 : 0);
