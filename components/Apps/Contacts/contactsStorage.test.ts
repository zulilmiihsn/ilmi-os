import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { installMemoryStorage } from '@/utils/testStorage';
import {
	CONTACTS_STORAGE_KEY,
	addContact,
	createDefaultContacts,
	decodeContacts,
	deleteContact,
	filterContacts,
	formatContactShareText,
	getFullName,
	getInitials,
	groupContactsAlphabetically,
	loadContactsResult,
	parseAvatarGradient,
	saveContacts,
	updateContact,
	type Contact,
} from './contactsStorage';

describe('contactsStorage', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		({ restore: restoreStorage } = installMemoryStorage());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	describe('loadContactsResult and saveContacts data integrity', () => {
		it('seeds realistic defaults including My Card when storage key is absent', () => {
			const result = loadContactsResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toEqual(createDefaultContacts());

			const myCard = result.data.find(c => c.isMyCard);
			expect(myCard).toBeDefined();
			if (!myCard) return;
			expect(getFullName(myCard)).toBe('Zul Ilmi Ihsan');
			expect(getInitials(myCard)).toBe('ZI');
			expect(myCard.company).toBe('iLmi OS');
			expect(myCard.role).toBe('Product Engineer & Creator of iLmi');
			expect(myCard.phone).toBe('+6282335957323');
			expect(myCard.email).toBe('zulilmiihsn@gmail.com');
			expect(myCard.website).toBe('zulilmiihsn.pages.dev');
			expect(myCard.github).toBe('github.com/zulilmiihsn');
		});

		it('preserves valid-empty [] without reseeding defaults', () => {
			expect(saveContacts([])).toBe(true);
			const result = loadContactsResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toEqual([]);
		});

		it('flags corrupted JSON or invalid schema and leaves stored payload untouched', () => {
			const brokenJson = '{not-valid-json';
			globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, brokenJson);

			const loadedBroken = loadContactsResult();
			expect(loadedBroken.corrupted).toBe(true);
			expect(loadedBroken.data).toEqual(createDefaultContacts());
			expect(globalThis.localStorage.getItem(CONTACTS_STORAGE_KEY)).toBe(brokenJson);

			const invalidSchema = JSON.stringify([{ id: 'c1', firstName: 123 }]);
			globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, invalidSchema);

			const loadedInvalid = loadContactsResult();
			expect(loadedInvalid.corrupted).toBe(true);
			expect(globalThis.localStorage.getItem(CONTACTS_STORAGE_KEY)).toBe(invalidSchema);

			expect(decodeContacts(null)).toBeNull();
			expect(decodeContacts({})).toBeNull();
			expect(
				decodeContacts([
					{
						id: 'dup',
						firstName: 'A',
						lastName: 'B',
						company: '',
						role: '',
						phone: '',
						email: '',
						website: '',
						location: '',
						notes: '',
						avatarColor: '#4a5568,#2d3748',
					},
					{
						id: 'dup',
						firstName: 'C',
						lastName: 'D',
						company: '',
						role: '',
						phone: '',
						email: '',
						website: '',
						location: '',
						notes: '',
						avatarColor: '#4a5568,#2d3748',
					},
				])
			).toBeNull();

			// Write lock preserves corrupted payload
			expect(saveContacts(loadedInvalid.data, { writeLocked: true })).toBe(false);
			expect(globalThis.localStorage.getItem(CONTACTS_STORAGE_KEY)).toBe(invalidSchema);
		});

		it('returns observable boolean on saveContacts success and failure without throwing', () => {
			const defaults = createDefaultContacts();
			expect(saveContacts(defaults)).toBe(true);
			expect(loadContactsResult()).toEqual({ data: defaults, corrupted: false });

			vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
				throw new DOMException('Quota exceeded', 'QuotaExceededError');
			});
			expect(saveContacts(defaults)).toBe(false);

			vi.restoreAllMocks();
			restoreStorage?.();
			({ restore: restoreStorage } = installMemoryStorage({ hostileGetter: true }));

			const fallback = loadContactsResult();
			expect(fallback.corrupted).toBe(false);
			expect(fallback.data).toEqual(createDefaultContacts());
			expect(saveContacts(defaults)).toBe(false);
		});
	});

	describe('CRUD helpers, formatting, grouping, and search filtering', () => {
		it('adds, updates, and deletes contacts cleanly', () => {
			const initial = createDefaultContacts();

			expect(addContact(initial, { firstName: '   ', lastName: '', company: '' })).toBeNull();

			const created = addContact(initial, {
				firstName: '  Budi  ',
				lastName: '  Santoso ',
				company: '  Borneo Tech ',
				role: 'Mobile Engineer',
				phone: '+62 812-0000-1111',
				email: 'budi@borneo.tech',
				website: 'borneo.tech',
				location: 'Pontianak, Indonesia',
				notes: 'Met at React meetup',
				avatarColor: '#3a7bd5,#265394',
			});

			expect(created).not.toBeNull();
			if (!created) return;
			expect(created.contact.firstName).toBe('Budi');
			expect(created.contact.lastName).toBe('Santoso');
			expect(created.contact.company).toBe('Borneo Tech');
			expect(created.contacts).toHaveLength(initial.length + 1);

			const updated = updateContact(created.contacts, created.contact.id, {
				role: 'Lead Mobile Engineer',
				location: 'Yogyakarta, Indonesia',
				avatarColor: '#2f8f83',
			});
			const edited = updated.find(c => c.id === created.contact.id);
			expect(edited?.role).toBe('Lead Mobile Engineer');
			expect(edited?.location).toBe('Yogyakarta, Indonesia');
			expect(edited?.avatarColor).toBe('#2f8f83');
			expect(parseAvatarGradient('#2f8f83')).toEqual(['#2f8f83', '#2d3748']);

			const removed = deleteContact(updated, created.contact.id);
			expect(removed.some(c => c.id === created.contact.id)).toBe(false);
			expect(removed).toHaveLength(initial.length);
		});

		it('groups contacts alphabetically excluding My Card and places non-letters under #', () => {
			const defaults = createDefaultContacts();
			const sampleContacts: Contact[] = [
				...defaults,
				{
					id: 'contact-alice',
					firstName: 'Alice',
					lastName: 'Tan',
					company: '',
					role: '',
					phone: '',
					email: '',
					website: '',
					location: '',
					notes: '',
					avatarColor: '#4a5568,#2d3748',
				},
				{
					id: 'contact-112',
					firstName: '112',
					lastName: 'Emergency',
					company: '',
					role: '',
					phone: '112',
					email: '',
					website: '',
					location: '',
					notes: '',
					avatarColor: '#b85d6f,#833c4b',
				},
			];
			const sections = groupContactsAlphabetically(sampleContacts);

			const allGroupedIds = sections.flatMap(section => section.contacts.map(c => c.id));
			expect(allGroupedIds).not.toContain('contact-my-card');

			expect(sections.map(s => s.letter)).toEqual(['A', '#']);
			expect(sections[0]?.contacts[0]?.firstName).toBe('Alice');
			expect(sections[sections.length - 1]?.letter).toBe('#');
		});

		it('filters contacts across name, company, role, phone, email, location, and notes', () => {
			const myCard = createDefaultContacts();
			const sampleContacts: Contact[] = [
				...myCard,
				{
					id: 'contact-nadia',
					firstName: 'Nadia',
					lastName: 'Putri',
					company: 'Karsa Labs',
					role: 'Frontend Engineer',
					phone: '+62 821-5509-7412',
					email: 'nadia@karsalabs.id',
					website: 'karsalabs.id',
					location: 'Bandung, Indonesia',
					notes: 'Accessibility specialist.',
					avatarColor: '#c26a4a,#8e442b',
				},
			];
			expect(filterContacts(sampleContacts, '   ')).toHaveLength(sampleContacts.length);

			const byCity = filterContacts(sampleContacts, 'bandung');
			expect(byCity.map(c => c.id)).toEqual(['contact-nadia']);

			const byRole = filterContacts(sampleContacts, 'product engineer');
			expect(byRole.map(c => c.id)).toEqual(['contact-my-card']);

			const byEmail = filterContacts(sampleContacts, 'zulilmiihsn@gmail.com');
			expect(byEmail.map(c => c.id)).toEqual(['contact-my-card']);

			const byPhone = filterContacts(sampleContacts, '5509-7412');
			expect(byPhone.map(c => c.id)).toEqual(['contact-nadia']);

			const noMatch = filterContacts(sampleContacts, 'nonexistent-query-xyz');
			expect(noMatch).toEqual([]);
		});

		it('computes initials and share text for named and company-only contacts', () => {
			const companyOnly: Contact = {
				id: 'c-org',
				firstName: '',
				lastName: '',
				company: 'Samarinda Tech',
				role: '',
				phone: '+62 541-123456',
				email: 'hello@samarinda.tech',
				website: '',
				location: '',
				notes: '',
				avatarColor: '#4a5568,#2d3748',
			};
			expect(getFullName(companyOnly)).toBe('Samarinda Tech');
			expect(getInitials(companyOnly)).toBe('S');

			const summary = formatContactShareText(companyOnly);
			expect(summary).toContain('Samarinda Tech');
			expect(summary).toContain('Phone: +62 541-123456');
			expect(summary).toContain('Email: hello@samarinda.tech');
		});
	});
});
