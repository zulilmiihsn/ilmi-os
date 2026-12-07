import { describe, it, expect, afterEach, vi } from 'vitest';
import {
	MESSAGES_KEY,
	SEED_CONVERSATIONS,
	addIncomingMessage,
	addMessage,
	createConversation,
	deleteConversations,
	filterConversations,
	formatDayLabel,
	formatMessageTime,
	initials,
	isValidConversations,
	lastMessage,
	loadConversationsResult,
	markRead,
	mergeCloudMessages,
	pickAutoReply,
	type Conversation,
} from './conversations';

const convo = (over: Partial<Conversation> = {}): Conversation => ({
	id: 'c1',
	name: 'Ilham',
	read: false,
	messages: [
		{ id: 'm1', fromMe: false, text: 'halo', sentAt: '2026-09-22T09:12:00.000Z' },
		{ id: 'm2', fromMe: true, text: 'halo juga', sentAt: '2026-09-22T09:20:00.000Z' },
	],
	...over,
});

describe('messages store helpers', () => {
	it('validates stored payloads', () => {
		expect(isValidConversations([convo()])).toBe(true);
		expect(isValidConversations([{ ...convo(), read: 'yes' }])).toBe(false);
		expect(isValidConversations(null)).toBe(false);
	});

	it('appends sent messages and marks read', () => {
		const next = addMessage([convo()], 'c1', '  oke  ');
		expect(next[0]?.messages).toHaveLength(3);
		expect(next[0]?.messages[2]).toMatchObject({ fromMe: true, text: 'oke' });
		expect(next[0]?.read).toBe(true);
		expect(addMessage([convo()], 'c1', '   ')).toHaveLength(1);
		expect(addMessage([convo()], 'nope', 'hi')[0]?.messages).toHaveLength(2);
	});

	it('creates threads with the first message', () => {
		const next = createConversation([], '  555-01  ', 'hello');
		expect(next).toHaveLength(1);
		expect(next[0]).toMatchObject({ name: '555-01', read: true });
		expect(next[0]?.messages).toHaveLength(1);
		expect(createConversation([], '', 'hi')).toHaveLength(0);
		expect(createConversation([], 'x', '')).toHaveLength(0);
	});

	it('marks threads read and reads last messages', () => {
		expect(markRead([convo()], 'c1')[0]?.read).toBe(true);
		expect(lastMessage(convo())?.id).toBe('m2');
		expect(lastMessage(convo({ messages: [] }))).toBeNull();
	});

	it('deletes selected conversations by id', () => {
		const convos = [convo({ id: 'a', name: 'Ilham' }), convo({ id: 'b', name: 'Kurir' })];
		expect(deleteConversations(convos, new Set())).toBe(convos);
		expect(deleteConversations(convos, new Set(['a'])).map(c => c.id)).toEqual(['b']);
		expect(deleteConversations(convos, new Set(['a', 'b']))).toEqual([]);
	});

	it('filters by name or text', () => {
		const convos = [convo({ id: 'a', name: 'Ilham' }), convo({ id: 'b', name: 'Kurir' })];
		expect(filterConversations(convos, '').map(c => c.id)).toEqual(['a', 'b']);
		expect(filterConversations(convos, 'kur').map(c => c.id)).toEqual(['b']);
		expect(filterConversations(convos, 'HALO').map(c => c.id)).toEqual(['a', 'b']);
		expect(filterConversations(convos, 'zzz')).toHaveLength(0);
	});

	it('formats times relatively without NaN', () => {
		const now = new Date('2026-09-22T12:00:00');
		const timeOpts = { hour: 'numeric', minute: '2-digit' } as const;
		expect(formatMessageTime('2026-09-22T09:41:00', now)).toBe(
			new Date('2026-09-22T09:41:00').toLocaleTimeString([], timeOpts)
		);
		expect(formatMessageTime('2026-09-21T09:41:00', now)).toContain('Yesterday');
		expect(formatMessageTime('garbage', now)).toBe('');
		expect(formatDayLabel('2026-09-22T09:41:00', now)).toBe('Today');
		expect(formatDayLabel('2026-09-21T09:41:00', now)).toBe('Yesterday');
		expect(formatDayLabel('2026-09-10T09:41:00', now)).toBe(
			new Date('2026-09-10T09:41:00').toLocaleDateString([], {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
			})
		);
	});

	it('derives avatar initials', () => {
		expect(initials('Ilham Maulana')).toBe('IM');
		expect(initials('kurir')).toBe('K');
		expect(initials('  ')).toBe('?');
	});

	it('appends incoming replies and picks contextual auto-replies', () => {
		const next = addIncomingMessage([convo()], 'c1', '  Siap!  ');
		expect(next[0]?.messages).toHaveLength(3);
		expect(next[0]?.messages[2]).toMatchObject({ fromMe: false, text: 'Siap!' });
		expect(addIncomingMessage([convo()], 'c1', '   ')[0]?.messages).toHaveLength(2);
		expect(pickAutoReply('Ilham', 'Halo bro')).toContain('Halo');
		expect(pickAutoReply('Ilham', 'On my way')).toContain('dekat');
		expect(pickAutoReply('Ilham', 'Jadi gak?')).toContain('cek');
		expect(pickAutoReply('Kurir Paket', 'Sudah diterima')).toContain('konfirmasinya');
	});
});

describe('messages storage corruption detection', () => {
	const holder = globalThis as unknown as { window?: unknown; localStorage?: Storage };
	const origWindow = holder.window;
	const origStorage = holder.localStorage;

	afterEach(() => {
		vi.restoreAllMocks();
		holder.window = origWindow;
		holder.localStorage = origStorage;
	});

	function installStorage(initial?: Record<string, string>) {
		const map = new Map<string, string>(Object.entries(initial ?? {}));
		const storage = {
			getItem: (k: string) => (map.has(k) ? (map.get(k) ?? null) : null),
			setItem: (k: string, v: string) => {
				map.set(k, v);
			},
			removeItem: (k: string) => {
				map.delete(k);
			},
			clear: () => map.clear(),
			key: (i: number) => Array.from(map.keys())[i] ?? null,
			get length() {
				return map.size;
			},
		} as unknown as Storage;
		holder.localStorage = storage;
		holder.window = { localStorage: storage };
		return map;
	}

	it('distinguishes absent, valid-empty, and corrupted payloads without overwriting storage', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		installStorage();
		expect(loadConversationsResult()).toEqual({
			conversations: SEED_CONVERSATIONS,
			corrupted: false,
		});

		installStorage({ [MESSAGES_KEY]: '[]' });
		expect(loadConversationsResult()).toEqual({ conversations: [], corrupted: false });

		const invalidMap = installStorage({ [MESSAGES_KEY]: '{broken' });
		expect(loadConversationsResult()).toEqual({
			conversations: SEED_CONVERSATIONS,
			corrupted: true,
		});
		expect(invalidMap.get(MESSAGES_KEY)).toBe('{broken');

		const wrongShapeMap = installStorage({ [MESSAGES_KEY]: JSON.stringify([{ bad: true }]) });
		expect(loadConversationsResult()).toEqual({
			conversations: SEED_CONVERSATIONS,
			corrupted: true,
		});
		expect(wrongShapeMap.get(MESSAGES_KEY)).toBe(JSON.stringify([{ bad: true }]));
	});
});

describe('mergeCloudMessages', () => {
	it('creates cloud threads, deduplicates records, and reports only newly arrived peer messages', () => {
		const initial = [convo({ id: 'ilham', name: 'Ilham', read: true })];
		const records = [
			{
				id: 'rec-1',
				fromHandle: 'nadia',
				toHandle: 'zul',
				body: 'Halo dari device lain!',
				createdAt: '2026-12-06T10:00:00.000Z',
			},
			{
				id: 'rec-2',
				fromHandle: 'zul',
				toHandle: 'nadia',
				body: 'Masuk!',
				createdAt: '2026-12-06T10:01:00.000Z',
			},
		];

		const first = mergeCloudMessages(initial, records, 'zul');
		expect(first.changed).toBe(true);
		expect(first.newIncoming).toHaveLength(1);
		expect(first.newIncoming[0]?.id).toBe('rec-1');
		expect(first.conversations[0]).toMatchObject({
			id: 'cloud:nadia',
			name: 'nadia@ilmi.os',
			read: false,
		});
		expect(first.conversations[0]?.messages.map(m => ({ id: m.id, fromMe: m.fromMe }))).toEqual([
			{ id: 'cloud:rec-1', fromMe: false },
			{ id: 'cloud:rec-2', fromMe: true },
		]);

		// Re-merging identical records is a strict no-op.
		const second = mergeCloudMessages(first.conversations, records, 'zul');
		expect(second.changed).toBe(false);
		expect(second.newIncoming).toHaveLength(0);
		expect(second.conversations).toBe(first.conversations);
	});
});
