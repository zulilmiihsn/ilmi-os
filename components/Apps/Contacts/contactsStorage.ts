import { generateId } from '@/utils/id';

export const CONTACTS_STORAGE_KEY = 'ilmi:contacts:v1';
export const CONTACTS_CHANGED_EVENT = 'ilmi:contacts-changed';

export interface Contact {
	id: string;
	firstName: string;
	lastName: string;
	company: string;
	role: string;
	phone: string;
	email: string;
	website: string;
	github?: string;
	location: string;
	notes: string;
	isMyCard?: boolean;
	/** Gradient pair `'#from,#to'` or single hex color `'#hex'`. */
	avatarColor: string;
}

export interface ContactsLoadResult {
	data: Contact[];
	corrupted: boolean;
}

export interface ContactSection {
	letter: string;
	contacts: Contact[];
}

export interface NewContactInput {
	firstName: string;
	lastName?: string;
	company?: string;
	role?: string;
	phone?: string;
	email?: string;
	website?: string;
	github?: string;
	location?: string;
	notes?: string;
	avatarColor?: string;
}

export interface ContactUpdate {
	firstName?: string;
	lastName?: string;
	company?: string;
	role?: string;
	phone?: string;
	email?: string;
	website?: string;
	github?: string;
	location?: string;
	notes?: string;
	avatarColor?: string;
}

export interface AvatarPalette {
	id: string;
	label: string;
	value: string;
	from: string;
	to: string;
}

export const AVATAR_PALETTES: readonly AvatarPalette[] = [
	{ id: 'slate', label: 'Slate', value: '#4a5568,#2d3748', from: '#4a5568', to: '#2d3748' },
	{ id: 'ocean', label: 'Ocean', value: '#3a7bd5,#265394', from: '#3a7bd5', to: '#265394' },
	{ id: 'teal', label: 'Teal', value: '#2f8f83,#1d5e56', from: '#2f8f83', to: '#1d5e56' },
	{
		id: 'terracotta',
		label: 'Terracotta',
		value: '#c26a4a,#8e442b',
		from: '#c26a4a',
		to: '#8e442b',
	},
	{ id: 'sage', label: 'Sage', value: '#588157,#3a5a40', from: '#588157', to: '#3a5a40' },
	{ id: 'amber', label: 'Amber', value: '#b9843b,#825922', from: '#b9843b', to: '#825922' },
	{ id: 'rose', label: 'Rose', value: '#b85d6f,#833c4b', from: '#b85d6f', to: '#833c4b' },
	{ id: 'steel', label: 'Steel', value: '#5b6796,#3c4466', from: '#5b6796', to: '#3c4466' },
] as const;

export const DEFAULT_AVATAR_COLOR = '#4a5568,#2d3748';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidAvatarColor(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	const parts = value.split(',').map(part => part.trim());
	if (parts.length === 1) {
		const single = parts[0];
		return single !== undefined && HEX_COLOR_RE.test(single);
	}
	if (parts.length === 2) {
		const from = parts[0];
		const to = parts[1];
		return (
			from !== undefined && to !== undefined && HEX_COLOR_RE.test(from) && HEX_COLOR_RE.test(to)
		);
	}
	return false;
}

export function parseAvatarGradient(avatarColor: string): [string, string] {
	const parts = avatarColor.split(',').map(part => part.trim());
	const from = parts[0];
	const to = parts[1];
	if (from && to && HEX_COLOR_RE.test(from) && HEX_COLOR_RE.test(to)) {
		return [from, to];
	}
	if (from && HEX_COLOR_RE.test(from)) {
		return [from, '#2d3748'];
	}
	return ['#4a5568', '#2d3748'];
}

export function createDefaultContacts(): Contact[] {
	return [
		{
			id: 'contact-my-card',
			firstName: 'Zul Ilmi',
			lastName: 'Ihsan',
			company: 'iLmi OS',
			role: 'Product Engineer & Creator of iLmi',
			phone: '+6282335957323',
			email: 'zulilmiihsn@gmail.com',
			website: 'zulilmiihsn.pages.dev',
			github: 'github.com/zulilmiihsn',
			location: 'Samarinda, Indonesia',
			notes: 'Creator of iLmi macOS/iOS interactive portfolio simulator.',
			isMyCard: true,
			avatarColor: '#4a5568,#2d3748',
		},
		{
			id: 'contact-apple-support',
			firstName: 'Apple',
			lastName: 'Support',
			company: 'Apple Inc.',
			role: 'Technical Support',
			phone: '+1 (800) 275-2273',
			email: 'support@apple.com',
			website: 'support.apple.com',
			location: 'Cupertino, CA',
			notes: 'AppleCare hardware and software assistance.',
			avatarColor: '#5b6796,#3c4466',
		},
		{
			id: 'contact-ilham',
			firstName: 'Ilham',
			lastName: 'Pratama',
			company: 'Nusantara Studio',
			role: 'Product Designer',
			phone: '+62 813-4820-9102',
			email: 'ilham.pratama@nusantara.design',
			website: 'nusantara.design',
			location: 'Jakarta, Indonesia',
			notes: 'Design systems collaborator and UI reviewer.',
			avatarColor: '#3a7bd5,#265394',
		},
		{
			id: 'contact-keluarga',
			firstName: 'Keluarga',
			lastName: 'Samarinda',
			company: '',
			role: 'Family',
			phone: '+62 852-4701-3318',
			email: 'keluarga.smd@icloud.com',
			website: '',
			location: 'Samarinda, East Kalimantan',
			notes: 'Home landline and family contact card.',
			avatarColor: '#2f8f83,#1d5e56',
		},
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
			notes: 'TypeScript and web accessibility specialist.',
			avatarColor: '#c26a4a,#8e442b',
		},
		{
			id: 'contact-raka',
			firstName: 'Raka',
			lastName: 'Wijaya',
			company: 'Kalimantan Cloud',
			role: 'Systems Architect',
			phone: '+62 811-5890-2240',
			email: 'raka.wijaya@kalcloud.id',
			website: 'kalcloud.id',
			location: 'Balikpapan, Indonesia',
			notes: 'Infrastructure and distributed systems mentor.',
			avatarColor: '#588157,#3a5a40',
		},
	];
}

function decodeContact(record: unknown): Contact | null {
	if (typeof record !== 'object' || record === null || Array.isArray(record)) return null;
	const item = record as Record<string, unknown>;
	if (typeof item.id !== 'string' || item.id.trim().length === 0) return null;
	if (typeof item.firstName !== 'string') return null;
	if (typeof item.lastName !== 'string') return null;
	if (typeof item.company !== 'string') return null;
	if (typeof item.role !== 'string') return null;
	if (typeof item.phone !== 'string') return null;
	if (typeof item.email !== 'string') return null;
	if (typeof item.website !== 'string') return null;
	if (item.github !== undefined && typeof item.github !== 'string') return null;
	if (typeof item.location !== 'string') return null;
	if (typeof item.notes !== 'string') return null;
	if (item.isMyCard !== undefined && typeof item.isMyCard !== 'boolean') return null;
	if (!isValidAvatarColor(item.avatarColor)) return null;

	const contact: Contact = {
		id: item.id,
		firstName: item.firstName,
		lastName: item.lastName,
		company: item.company,
		role: item.role,
		phone: item.phone,
		email: item.email,
		website: item.website,
		location: item.location,
		notes: item.notes,
		avatarColor: item.avatarColor,
	};
	if (item.isMyCard === true) {
		contact.isMyCard = true;
	}
	if (typeof item.github === 'string' && item.github.trim().length > 0) {
		contact.github = item.github;
	}
	return contact;
}

/**
 * Strictly validate an unknown payload into `Contact[]`.
 * An empty array `[]` is legal and preserved (never reseeded).
 */
export function decodeContacts(payload: unknown): Contact[] | null {
	if (!Array.isArray(payload)) return null;
	const contacts: Contact[] = [];
	const seenIds = new Set<string>();
	for (const entry of payload) {
		const decoded = decodeContact(entry);
		if (!decoded || seenIds.has(decoded.id)) return null;
		seenIds.add(decoded.id);
		contacts.push(decoded);
	}
	return contacts;
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		return storage ?? null;
	} catch {
		return null;
	}
}

/**
 * Load contacts from localStorage while distinguishing:
 * - absent key -> seed defaults (`corrupted: false`)
 * - valid empty `[]` -> keep `[]` (`corrupted: false`)
 * - invalid/corrupted payload -> return defaults (`corrupted: true`) without touching storage
 * - unavailable/throwing storage -> return defaults (`corrupted: false`) without throwing
 */
export function loadContactsResult(): ContactsLoadResult {
	const storage = getStorage();
	if (!storage) {
		return { data: createDefaultContacts(), corrupted: false };
	}

	let raw: string | null = null;
	try {
		raw = storage.getItem(CONTACTS_STORAGE_KEY);
	} catch {
		return { data: createDefaultContacts(), corrupted: false };
	}

	if (raw === null) {
		return { data: createDefaultContacts(), corrupted: false };
	}

	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeContacts(parsed);
		if (decoded !== null) {
			return { data: decoded, corrupted: false };
		}
		return { data: createDefaultContacts(), corrupted: true };
	} catch {
		return { data: createDefaultContacts(), corrupted: true };
	}
}

/**
 * Persist contacts to localStorage.
 * Refuses to write when `writeLocked` is true (preserving corrupted payloads).
 * Returns an observable boolean indicating whether persistence succeeded.
 */
export function saveContacts(
	contacts: readonly Contact[],
	options?: { writeLocked?: boolean }
): boolean {
	if (options?.writeLocked) return false;
	const storage = getStorage();
	if (!storage) return false;
	try {
		storage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
		if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
			window.dispatchEvent(new CustomEvent(CONTACTS_CHANGED_EVENT));
		}
		return true;
	} catch (error) {
		console.warn('[Contacts] failed to persist contacts', error);
		return false;
	}
}

export function getFullName(contact: Contact): string {
	const name = [contact.firstName.trim(), contact.lastName.trim()].filter(Boolean).join(' ');
	if (name.length > 0) return name;
	const company = contact.company.trim();
	if (company.length > 0) return company;
	return 'No Name';
}

export function getInitials(contact: Contact): string {
	const first = contact.firstName.trim();
	const last = contact.lastName.trim();
	const firstChar = first[0];
	const lastChar = last[0];
	if (firstChar && lastChar) {
		return `${firstChar}${lastChar}`.toUpperCase();
	}
	if (firstChar) {
		const secondWord = first.split(/\s+/)[1];
		const secondChar = secondWord?.[0];
		return secondChar ? `${firstChar}${secondChar}`.toUpperCase() : firstChar.toUpperCase();
	}
	if (lastChar) {
		return lastChar.toUpperCase();
	}
	const companyChar = contact.company.trim()[0];
	return companyChar ? companyChar.toUpperCase() : '?';
}

function getSectionLetter(contact: Contact): string {
	const label = getFullName(contact);
	const firstChar = label[0]?.toUpperCase() ?? '';
	if (/^[A-Z]$/.test(firstChar)) {
		return firstChar;
	}
	return '#';
}

/**
 * Group non-MyCard contacts alphabetically into A-Z (and `#`) sections.
 * `isMyCard` contacts are excluded so My Card renders in its dedicated section.
 */
export function groupContactsAlphabetically(contacts: readonly Contact[]): ContactSection[] {
	const regular = contacts
		.filter(contact => !contact.isMyCard)
		.sort((a, b) =>
			getFullName(a).localeCompare(getFullName(b), undefined, { sensitivity: 'base' })
		);

	const groups = new Map<string, Contact[]>();
	for (const contact of regular) {
		const letter = getSectionLetter(contact);
		const bucket = groups.get(letter);
		if (bucket) {
			bucket.push(contact);
		} else {
			groups.set(letter, [contact]);
		}
	}

	const letters = Array.from(groups.keys()).sort((a, b) => {
		if (a === '#') return 1;
		if (b === '#') return -1;
		return a.localeCompare(b);
	});

	const sections: ContactSection[] = [];
	for (const letter of letters) {
		const items = groups.get(letter);
		if (items && items.length > 0) {
			sections.push({ letter, contacts: items });
		}
	}
	return sections;
}

export function filterContacts(contacts: readonly Contact[], query: string): Contact[] {
	const normalized = query.trim().toLowerCase();
	if (normalized.length === 0) return [...contacts];
	return contacts.filter(contact => {
		const haystack = [
			getFullName(contact),
			contact.company,
			contact.role,
			contact.phone,
			contact.email,
			contact.website,
			contact.location,
			contact.notes,
		]
			.join(' ')
			.toLowerCase();
		return haystack.includes(normalized);
	});
}

export function addContact(
	contacts: readonly Contact[],
	input: NewContactInput
): { contacts: Contact[]; contact: Contact } | null {
	const firstName = input.firstName.trim();
	const lastName = (input.lastName ?? '').trim();
	const company = (input.company ?? '').trim();
	if (firstName.length === 0 && lastName.length === 0 && company.length === 0) {
		return null;
	}

	const avatarColor =
		input.avatarColor && isValidAvatarColor(input.avatarColor)
			? input.avatarColor
			: DEFAULT_AVATAR_COLOR;

	const trimmedGithub = (input.github ?? '').trim();
	const contact: Contact = {
		id: generateId('contact'),
		firstName,
		lastName,
		company,
		role: (input.role ?? '').trim(),
		phone: (input.phone ?? '').trim(),
		email: (input.email ?? '').trim(),
		website: (input.website ?? '').trim(),
		...(trimmedGithub ? { github: trimmedGithub } : {}),
		location: (input.location ?? '').trim(),
		notes: (input.notes ?? '').trim(),
		avatarColor,
	};

	return {
		contact,
		contacts: [...contacts, contact],
	};
}

export function updateContact(
	contacts: readonly Contact[],
	id: string,
	updates: ContactUpdate
): Contact[] {
	return contacts.map(contact => {
		if (contact.id !== id) return contact;
		const nextFirstName =
			updates.firstName !== undefined ? updates.firstName.trim() : contact.firstName;
		const nextLastName =
			updates.lastName !== undefined ? updates.lastName.trim() : contact.lastName;
		const nextCompany = updates.company !== undefined ? updates.company.trim() : contact.company;

		const hasIdentity =
			nextFirstName.length > 0 || nextLastName.length > 0 || nextCompany.length > 0;

		return {
			...contact,
			firstName: hasIdentity ? nextFirstName : contact.firstName,
			lastName: hasIdentity ? nextLastName : contact.lastName,
			company: hasIdentity ? nextCompany : contact.company,
			role: updates.role !== undefined ? updates.role.trim() : contact.role,
			phone: updates.phone !== undefined ? updates.phone.trim() : contact.phone,
			email: updates.email !== undefined ? updates.email.trim() : contact.email,
			website: updates.website !== undefined ? updates.website.trim() : contact.website,
			github: updates.github !== undefined ? updates.github.trim() || undefined : contact.github,
			location: updates.location !== undefined ? updates.location.trim() : contact.location,
			notes: updates.notes !== undefined ? updates.notes.trim() : contact.notes,
			avatarColor:
				updates.avatarColor !== undefined && isValidAvatarColor(updates.avatarColor)
					? updates.avatarColor
					: contact.avatarColor,
		};
	});
}

export function deleteContact(contacts: readonly Contact[], id: string): Contact[] {
	return contacts.filter(contact => contact.id !== id);
}

export function formatContactShareText(contact: Contact): string {
	const lines: string[] = [getFullName(contact)];
	const subtitle = [contact.role, contact.company].filter(Boolean).join(' - ');
	if (subtitle) lines.push(subtitle);
	if (contact.phone) lines.push(`Phone: ${contact.phone}`);
	if (contact.email) lines.push(`Email: ${contact.email}`);
	if (contact.website) lines.push(`Website: ${contact.website}`);
	if (contact.github) lines.push(`GitHub: ${contact.github}`);
	if (contact.location) lines.push(`Location: ${contact.location}`);
	return lines.join('\n');
}
