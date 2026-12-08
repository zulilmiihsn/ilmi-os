'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
	AlertCircle,
	Check,
	ChevronLeft,
	ChevronRight,
	Cloud,
	Globe,
	Mail,
	MessageCircle,
	Phone,
	Plus,
	Search,
	User,
	UserPlus,
	Users,
	Video,
	X,
} from 'lucide-react';
import { useSettingsStore } from '../../../stores/settings';
import { useCloudStore } from '../../../stores/cloud';
import {
	buildDirectoryUsers,
	formatIlmiAddress,
	isIlmiAddress,
	type DirectoryUser,
} from '../../../utils/ilmiCloud/protocol';
import { useFocusTrap, useRestoreFocus } from '../../../utils/hooks';
import {
	CONTACTS_CHANGED_EVENT,
	CONTACTS_STORAGE_KEY,
	addContact,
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
import {
	ContactEditorSheet,
	emptyFormState,
	formStateFromContact,
	type ContactFormState,
} from './ContactEditorSheet';

const ALPHABET_INDEX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');

function dispatchOpenApp(appId: 'messages' | 'phone' | 'mail') {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(new CustomEvent('ilmi:open-app', { detail: appId }));
}

function copyTextToClipboard(text: string): Promise<boolean> {
	if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
		return navigator.clipboard
			.writeText(text)
			.then(() => true)
			.catch(() => false);
	}
	if (typeof document === 'undefined') return Promise.resolve(false);
	try {
		const textarea = document.createElement('textarea');
		textarea.value = text;
		textarea.setAttribute('readonly', '');
		textarea.style.position = 'fixed';
		textarea.style.opacity = '0';
		document.body.appendChild(textarea);
		textarea.select();
		const copied = document.execCommand('copy');
		document.body.removeChild(textarea);
		return Promise.resolve(copied);
	} catch {
		return Promise.resolve(false);
	}
}

function renderContactListName(contact: Contact) {
	const first = contact.firstName.trim();
	const last = contact.lastName.trim();
	if (first && last) {
		return (
			<>
				<span className="font-normal">{first}</span>{' '}
				<span className="font-semibold">{last}</span>
			</>
		);
	}
	const single = first || last || contact.company.trim() || 'No Name';
	return <span className="font-semibold">{single}</span>;
}

export default function Contacts() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const cloudHandle = useCloudStore(s => s.handle);
	const cloudConfigured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const refreshDirectory = useCloudStore(s => s.refreshDirectory);
	const syncContactsToCloud = useCloudStore(s => s.syncContactsToCloud);
	const openMessagesTo = useCloudStore(s => s.openMessagesTo);
	const openMailTo = useCloudStore(s => s.openMailTo);

	const [contacts, setContacts] = useState<Contact[]>([]);
	const [corrupted, setCorrupted] = useState(false);
	const [persistError, setPersistError] = useState(false);
	const [mounted, setMounted] = useState(false);
	const corruptedRef = useRef(false);

	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [selectedCloudHandle, setSelectedCloudHandle] = useState<string | null>(null);
	const [mobileView, setMobileView] = useState<'lists' | 'list' | 'detail'>('list');
	const [activeList, setActiveList] = useState<'all' | 'icloud' | 'ilmi'>('all');
	const [searchQuery, setSearchQuery] = useState('');
	const [copiedId, setCopiedId] = useState<string | null>(null);
	const [videoNotice, setVideoNotice] = useState<string | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

	// Add / Edit modal state
	const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [form, setForm] = useState<ContactFormState>(emptyFormState);
	const [formError, setFormError] = useState<string | null>(null);
	const [modalSaveError, setModalSaveError] = useState<string | null>(null);

	const dialogRef = useRef<HTMLDivElement | null>(null);
	const firstNameInputRef = useRef<HTMLInputElement | null>(null);
	const copyTimerRef = useRef<number | null>(null);
	const videoNoticeTimerRef = useRef<number | null>(null);
	const mobileSectionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
	const desktopSectionRefs = useRef<Map<string, HTMLDivElement>>(new Map());

	const isModalOpen = modalMode !== null;
	useFocusTrap(isModalOpen, dialogRef);
	useRestoreFocus(isModalOpen, dialogRef);

	const syncFromStorage = useCallback(() => {
		const loaded = loadContactsResult();
		corruptedRef.current = loaded.corrupted;
		setCorrupted(loaded.corrupted);
		setContacts(loaded.data);
		setSelectedId(prev => {
			if (prev && loaded.data.some(c => c.id === prev)) return prev;
			const myCard = loaded.data.find(c => c.isMyCard);
			return myCard?.id ?? loaded.data[0]?.id ?? null;
		});
	}, []);

	useEffect(() => {
		syncFromStorage();
		setMounted(true);
		if (cloudConfigured) {
			void refreshDirectory();
		}
	}, [syncFromStorage, cloudConfigured, refreshDirectory]);

	useEffect(() => {
		const onContactsChanged = () => {
			syncFromStorage();
		};
		const onStorage = (event: StorageEvent) => {
			if (event.key === CONTACTS_STORAGE_KEY || event.key === null) {
				syncFromStorage();
			}
		};
		window.addEventListener(CONTACTS_CHANGED_EVENT, onContactsChanged);
		window.addEventListener('storage', onStorage);
		return () => {
			window.removeEventListener(CONTACTS_CHANGED_EVENT, onContactsChanged);
			window.removeEventListener('storage', onStorage);
		};
	}, [syncFromStorage]);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
			}
			if (videoNoticeTimerRef.current !== null) {
				window.clearTimeout(videoNoticeTimerRef.current);
			}
		};
	}, []);

	// Close modal on Escape
	useEffect(() => {
		if (!isModalOpen) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				setModalMode(null);
				setEditingId(null);
				setFormError(null);
				setModalSaveError(null);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [isModalOpen]);

	useEffect(() => {
		if (isModalOpen) {
			const frame = window.requestAnimationFrame(() => {
				firstNameInputRef.current?.focus();
			});
			return () => window.cancelAnimationFrame(frame);
		}
	}, [isModalOpen]);

	const filteredContacts = useMemo(
		() => filterContacts(contacts, searchQuery),
		[contacts, searchQuery]
	);

	const cloudUsers = useMemo(() => {
		const all = buildDirectoryUsers(onlinePeers, directory, cloudHandle);
		const q = searchQuery.trim().toLowerCase();
		if (!q) return all;
		return all.filter(
			u =>
				u.handle.toLowerCase().includes(q) ||
				u.displayName.toLowerCase().includes(q) ||
				`${u.handle}@ilmi.os`.includes(q)
		);
	}, [onlinePeers, directory, cloudHandle, searchQuery]);

	const selectedCloudUser = useMemo(() => {
		if (!selectedCloudHandle) return null;
		return cloudUsers.find(u => u.handle === selectedCloudHandle) ?? null;
	}, [cloudUsers, selectedCloudHandle]);

	const myCard = useMemo(
		() => filteredContacts.find(c => c.isMyCard) ?? null,
		[filteredContacts]
	);

	const sections = useMemo(
		() => groupContactsAlphabetically(filteredContacts),
		[filteredContacts]
	);

	const availableLetters = useMemo(
		() => new Set(sections.map(section => section.letter)),
		[sections]
	);

	const selectedContact = useMemo(() => {
		if (!selectedId) return null;
		return contacts.find(c => c.id === selectedId) ?? null;
	}, [contacts, selectedId]);

	const openAddModal = useCallback(() => {
		setForm(emptyFormState());
		setFormError(null);
		setModalSaveError(null);
		setEditingId(null);
		setModalMode('add');
	}, []);

	const openEditModal = useCallback((contact: Contact) => {
		setForm(formStateFromContact(contact));
		setFormError(null);
		setModalSaveError(null);
		setEditingId(contact.id);
		setModalMode('edit');
	}, []);

	const closeModal = useCallback(() => {
		setModalMode(null);
		setEditingId(null);
		setFormError(null);
		setModalSaveError(null);
	}, []);

	const handleSelectContact = useCallback((id: string, openMobileDetail: boolean) => {
		setSelectedCloudHandle(null);
		setSelectedId(id);
		setConfirmDeleteId(null);
		setVideoNotice(null);
		if (openMobileDetail) {
			setMobileView('detail');
		}
	}, []);

	const handleSelectCloudUser = useCallback((handle: string, openMobileDetail: boolean) => {
		setSelectedCloudHandle(handle);
		setConfirmDeleteId(null);
		setVideoNotice(null);
		if (openMobileDetail) {
			setMobileView('detail');
		}
	}, []);

	const handleSaveCloudUserToContacts = useCallback(
		(user: DirectoryUser) => {
			const addr = formatIlmiAddress(user.handle);
			const existing = contacts.find(c => c.email.toLowerCase() === addr.toLowerCase());
			if (existing) {
				setSelectedCloudHandle(null);
				setSelectedId(existing.id);
				return;
			}
			const parts = user.displayName.trim().split(/\s+/).filter(Boolean);
			const added = addContact(contacts, {
				firstName: parts[0] ?? user.handle,
				lastName: parts.slice(1).join(' '),
				company: 'iLmi OS',
				role: `@${user.handle}`,
				phone: '',
				email: addr,
				website: '',
				location: '',
				notes: 'Added from live @ilmi.os directory',
			});
			if (!added) return;
			const saved = saveContacts(added.contacts, { writeLocked: corruptedRef.current });
			if (!saved) {
				setPersistError(true);
				return;
			}
			setPersistError(false);
			setContacts(added.contacts);
			setSelectedCloudHandle(null);
			setSelectedId(added.contact.id);
			void syncContactsToCloud(added.contacts);
		},
		[contacts, syncContactsToCloud]
	);

	const handleVideoAction = useCallback(() => {
		setVideoNotice('FaceTime unavailable offline');
		if (videoNoticeTimerRef.current !== null) {
			window.clearTimeout(videoNoticeTimerRef.current);
		}
		videoNoticeTimerRef.current = window.setTimeout(() => {
			setVideoNotice(null);
		}, 2400);
	}, []);

	const handleShareContact = useCallback((contact: Contact) => {
		const text = formatContactShareText(contact);
		void copyTextToClipboard(text).then(ok => {
			if (!ok) return;
			setCopiedId(contact.id);
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
			}
			copyTimerRef.current = window.setTimeout(() => {
				setCopiedId(current => (current === contact.id ? null : current));
			}, 2000);
		});
	}, []);

	const handleFormSubmit = useCallback(
		(event: React.FormEvent) => {
			event.preventDefault();
			setFormError(null);
			setModalSaveError(null);

			const hasIdentity =
				form.firstName.trim().length > 0 ||
				form.lastName.trim().length > 0 ||
				form.company.trim().length > 0;
			if (!hasIdentity) {
				setFormError('Enter a first name, last name, or company.');
				return;
			}

			if (modalMode === 'add') {
				const added = addContact(contacts, form);
				if (!added) {
					setFormError('Enter a first name, last name, or company.');
					return;
				}
				const saved = saveContacts(added.contacts, { writeLocked: corruptedRef.current });
				if (!saved) {
					setPersistError(true);
					setModalSaveError(
						corruptedRef.current
							? 'Saved contacts data is corrupted and write-locked to prevent data loss.'
							: 'Unable to save contact. Browser storage is full or unavailable.'
					);
					return;
				}
				setPersistError(false);
				setContacts(added.contacts);
				setSelectedId(added.contact.id);
				setMobileView('detail');
				void syncContactsToCloud(added.contacts);
				closeModal();
				return;
			}

			if (modalMode === 'edit' && editingId) {
				const nextContacts = updateContact(contacts, editingId, form);
				const saved = saveContacts(nextContacts, { writeLocked: corruptedRef.current });
				if (!saved) {
					setPersistError(true);
					setModalSaveError(
						corruptedRef.current
							? 'Saved contacts data is corrupted and write-locked to prevent data loss.'
							: 'Unable to save changes. Browser storage is full or unavailable.'
					);
					return;
				}
				setPersistError(false);
				setContacts(nextContacts);
				void syncContactsToCloud(nextContacts);
				closeModal();
			}
		},
		[closeModal, contacts, editingId, form, modalMode, syncContactsToCloud]
	);

	const handleDeleteContact = useCallback(
		(contact: Contact) => {
			if (contact.isMyCard) return;
			const nextContacts = deleteContact(contacts, contact.id);
			const saved = saveContacts(nextContacts, { writeLocked: corruptedRef.current });
			if (!saved) {
				setPersistError(true);
				setConfirmDeleteId(null);
				return;
			}
			setPersistError(false);
			setContacts(nextContacts);
			setConfirmDeleteId(null);
			void syncContactsToCloud(nextContacts);
			const fallback = nextContacts.find(c => c.isMyCard) ?? nextContacts[0] ?? null;
			setSelectedId(fallback?.id ?? null);
			setMobileView('list');
		},
		[contacts, syncContactsToCloud]
	);

	const handleJumpToLetter = useCallback((letter: string, target: 'mobile' | 'desktop') => {
		const map = target === 'mobile' ? mobileSectionRefs.current : desktopSectionRefs.current;
		const el = map.get(letter);
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}, []);

	const bgCanvas = darkMode ? 'bg-[#000000] text-white' : 'bg-[#f2f2f7] text-[#1c1c1e]';
	const listBg = darkMode ? 'bg-[#000000]' : 'bg-[#ffffff]';
	const sidebarBg = darkMode
		? 'bg-[#1c1c1e] border-[#38383a]'
		: 'bg-[#f5f5f7] border-[#d1d1d6]';
	const cardBg = darkMode ? 'bg-[#1c1c1e]' : 'bg-[#ffffff]';
	const dividerColor = darkMode ? 'border-[#38383a]' : 'border-[#c6c6c8]/70';
	const subtleText = darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]';
	const searchBg = darkMode
		? 'bg-[#767680]/24 text-white placeholder-[#8e8e93]'
		: 'bg-[#767680]/[0.12] text-[#1c1c1e] placeholder-[#6e6e73]';

	const renderBanner = () => {
		if (!corrupted && !persistError) return null;
		return (
			<div
				role="alert"
				className={`mx-4 mt-2 mb-1 flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-snug ${
					darkMode
						? 'bg-[#ff453a]/15 text-[#ff6961] border border-[#ff453a]/30'
						: 'bg-[#ff3b30]/10 text-[#c92a22] border border-[#ff3b30]/25'
				}`}
			>
				<AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
				<div className="min-w-0 flex-1">
					{corrupted
						? 'Stored contacts data could not be read. Showing defaults without overwriting your stored data.'
						: 'Unable to save changes to browser storage. Your latest edits could not be persisted.'}
				</div>
				{!corrupted && (
					<button
						type="button"
						onClick={() => setPersistError(false)}
						aria-label="Dismiss storage warning"
						className="shrink-0 opacity-75 hover:opacity-100 p-0.5 rounded"
					>
						<X aria-hidden="true" className="w-3.5 h-3.5" />
					</button>
				)}
			</div>
		);
	};

	const renderContactDetail = (contact: Contact, isMobileLayout: boolean) => {
		const [gradFrom, gradTo] = parseAvatarGradient(contact.avatarColor);
		const fullName = getFullName(contact);
		const initials = getInitials(contact);
		const subtitle = [contact.role, contact.company].filter(Boolean).join(' · ');
		const isCopied = copiedId === contact.id;
		const isConfirmingDelete = confirmDeleteId === contact.id;
		const hasEmail = contact.email.trim().length > 0;

		return (
			<div
				className={`flex-1 min-h-0 overflow-y-auto ${
					darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'
				}`}
			>
				{/* iOS 18 Contact Poster Banner */}
				<div
					className={`relative px-4 text-white overflow-hidden ${
						isMobileLayout ? 'pt-5 pb-7' : 'pt-4 pb-6'
					}`}
					style={{
						backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.06) 36%, rgba(0,0,0,0.22) 100%), radial-gradient(circle at 50% 34%, rgba(255,255,255,0.16), transparent 58%), linear-gradient(180deg, ${gradFrom} 0%, ${gradTo} 100%)`,
					}}
				>
					{/* Seamless top gradient scrim for cohesive mobile edge */}
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 via-black/10 to-transparent"
					/>

					{/* Poster Top Navigation Controls (pinned on scroll) */}
					<div
						className={`sticky top-0 z-20 flex items-center justify-between ${
							isMobileLayout ? 'mb-6' : 'mb-5'
						}`}
					>
						{isMobileLayout ? (
							<button
								type="button"
								onClick={() => {
									setMobileView('list');
									setConfirmDeleteId(null);
									setVideoNotice(null);
								}}
								className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] inline-flex items-center gap-0.5 pl-2 pr-3 py-1.5 rounded-full active:scale-[0.98] text-[15px] font-medium text-white transition"
							>
								<ChevronLeft aria-hidden="true" className="w-4 h-4 -ml-0.5" />
								<span>Contacts</span>
							</button>
						) : (
							<span className="text-[12px] font-medium uppercase tracking-wider text-white/75">
								{contact.isMyCard ? 'My Card' : 'Contact Poster'}
							</span>
						)}

						<button
							type="button"
							onClick={() => openEditModal(contact)}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] px-3.5 py-1.5 rounded-full active:scale-[0.98] text-[15px] font-medium text-white transition"
						>
							Edit
						</button>
					</div>

					{/* Monogram Avatar + Identity */}
					<div className="relative z-10 flex flex-col items-center text-center">
						<div
							aria-hidden="true"
							className={`${
								isMobileLayout
									? 'w-[96px] h-[96px] text-[36px]'
									: 'w-[88px] h-[88px] text-[32px]'
							} rounded-full flex items-center justify-center font-semibold tracking-tight text-white border border-white/25 bg-white/15 shadow-lg mb-3.5`}
						>
							{initials}
						</div>
						<h2 className="text-[28px] leading-[34px] font-bold tracking-[0.01em] text-white break-words max-w-full">
							{fullName}
						</h2>
						{subtitle && (
							<p className="mt-1 text-[15px] leading-5 text-white/80 max-w-md">
								{subtitle}
							</p>
						)}
					</div>

					{/* 4 Authentic iOS 26 Liquid Glass Action Pills: message, call, video, mail */}
					<div className="relative z-10 mt-6 grid grid-cols-4 gap-2 max-w-md mx-auto">
						<button
							type="button"
							onClick={() => {
								if (isIlmiAddress(contact.email)) {
									openMessagesTo(contact.email.trim());
								} else {
									dispatchOpenApp('messages');
								}
							}}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							<MessageCircle aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">message</span>
						</button>
						<button
							type="button"
							onClick={() => dispatchOpenApp('phone')}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							<Phone aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">call</span>
						</button>
						<button
							type="button"
							onClick={handleVideoAction}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							<Video aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">video</span>
						</button>
						<button
							type="button"
							disabled={!hasEmail}
							onClick={() => {
								if (hasEmail) openMailTo(contact.email.trim());
							}}
							className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] transition ${
								hasEmail
									? 'bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] active:scale-[0.98]'
									: 'bg-white/[0.1] opacity-45 cursor-not-allowed'
							}`}
						>
							<Mail aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">mail</span>
						</button>
					</div>

					{/* Subtle inline FaceTime offline feedback toast */}
					{videoNotice && (
						<div
							role="status"
							aria-live="polite"
							className="relative z-10 mt-3 flex justify-center"
						>
							<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-[12px] font-medium text-white/95">
								<Video aria-hidden="true" className="w-3.5 h-3.5 text-white/80" />
								{videoNotice}
							</span>
						</div>
					)}
				</div>

				{/* Banner inside detail view if needed */}
				{renderBanner()}

				{/* Grouped iOS Detail Cards */}
				<div
					className={`px-4 pt-4 space-y-3 max-w-2xl mx-auto ${
						isMobileLayout
							? 'pb-[max(env(safe-area-inset-bottom),2rem)]'
							: 'pb-8'
					}`}
				>
					{contact.isMyCard && cloudHandle && (
						<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
							<div className={`text-[13px] ${subtleText} mb-0.5`}>iLmi Cloud</div>
							<div className="text-[16px] leading-[22px] font-mono text-ios-blue select-text break-all">
								{formatIlmiAddress(cloudHandle)}
							</div>
						</div>
					)}

					{contact.phone && (
						<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
							<div className={`text-[13px] ${subtleText} mb-0.5`}>mobile</div>
							<button
								type="button"
								onClick={() => dispatchOpenApp('phone')}
								className="text-[17px] leading-[22px] text-ios-blue hover:underline text-left select-text break-all"
							>
								{contact.phone}
							</button>
						</div>
					)}

					{contact.email && (
						<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
							<div className={`text-[13px] ${subtleText} mb-0.5`}>email</div>
							<button
								type="button"
								onClick={() => openMailTo(contact.email.trim())}
								className="text-[17px] leading-[22px] text-ios-blue hover:underline text-left select-text break-all"
							>
								{contact.email}
							</button>
						</div>
					)}

					{contact.website && (
						<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
							<div className={`text-[13px] ${subtleText} mb-0.5`}>website</div>
							<div className="text-[17px] leading-[22px] text-ios-blue select-text break-all">
								{contact.website}
							</div>
						</div>
					)}

					{contact.location && (
						<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
							<div className={`text-[13px] ${subtleText} mb-0.5`}>location</div>
							<div className="text-[17px] leading-[22px] select-text">
								{contact.location}
							</div>
						</div>
					)}

					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-1`}>Notes</div>
						<p
							className={`text-[15px] leading-relaxed whitespace-pre-wrap select-text ${
								contact.notes ? '' : subtleText
							}`}
						>
							{contact.notes || 'No notes'}
						</p>
					</div>

					{/* Authentic iOS Share Contact Grouped Row */}
					<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
						<button
							type="button"
							onClick={() => handleShareContact(contact)}
							className={`w-full px-4 py-3 flex items-center justify-between text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition ${
								darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
							}`}
						>
							<span>Share Contact</span>
							{isCopied && (
								<span
									role="status"
									aria-live="polite"
									className="inline-flex items-center gap-1 text-[14px] font-medium text-ios-blue"
								>
									<Check aria-hidden="true" className="w-4 h-4" />
									Copied
								</span>
							)}
						</button>
					</div>

					{/* Delete Contact Card (non-MyCard only) */}
					{!contact.isMyCard && (
						<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
							{isConfirmingDelete ? (
								<div className="p-3 flex items-center justify-between gap-2">
									<span className="text-[14px] font-medium">
										Delete {fullName}?
									</span>
									<div className="flex items-center gap-2">
										<button
											type="button"
											onClick={() => setConfirmDeleteId(null)}
											className={`px-3 py-1.5 rounded-lg text-[14px] font-medium transition active:scale-[0.98] ${
												darkMode
													? 'bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
													: 'bg-[#e5e5ea] text-[#1c1c1e] hover:bg-[#d1d1d6]'
											}`}
										>
											Cancel
										</button>
										<button
											type="button"
											onClick={() => handleDeleteContact(contact)}
											className="px-3 py-1.5 rounded-lg text-[14px] font-semibold bg-ios-red text-white hover:opacity-90 active:scale-[0.98] transition"
										>
											Delete
										</button>
									</div>
								</div>
							) : (
								<button
									type="button"
									onClick={() => setConfirmDeleteId(contact.id)}
									className="w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-red hover:bg-ios-red/10 active:scale-[0.99] transition"
								>
									Delete Contact
								</button>
							)}
						</div>
					)}
				</div>
			</div>
		);
	};

	const renderCloudUserDetail = (user: DirectoryUser, isMobileLayout: boolean) => {
		const addr = formatIlmiAddress(user.handle);
		const initial = (user.displayName.trim().charAt(0) || user.handle.charAt(0) || '?').toUpperCase();
		const alreadySaved = contacts.some(c => c.email.toLowerCase() === addr.toLowerCase());

		return (
			<div
				className={`flex-1 min-h-0 overflow-y-auto ${
					darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'
				}`}
			>
				<div
					className={`relative px-4 text-white overflow-hidden ${
						isMobileLayout ? 'pt-5 pb-7' : 'pt-4 pb-6'
					}`}
					style={{
						backgroundImage:
							'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 40%, rgba(0,0,0,0.24) 100%), linear-gradient(155deg, #0a84ff 0%, #3b5998 100%)',
					}}
				>
					<div
						className={`sticky top-0 z-20 flex items-center justify-between ${
							isMobileLayout ? 'mb-6' : 'mb-5'
						}`}
					>
						{isMobileLayout ? (
							<button
								type="button"
								onClick={() => setMobileView('list')}
								className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] inline-flex items-center gap-0.5 pl-2 pr-3 py-1.5 rounded-full active:scale-[0.98] text-[15px] font-medium text-white transition"
							>
								<ChevronLeft aria-hidden="true" className="w-4 h-4 -ml-0.5" />
								<span>Contacts</span>
							</button>
						) : (
							<span className="text-[12px] font-medium uppercase tracking-wider text-white/80">
								iLmi Cloud Directory
							</span>
						)}
						<span className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium text-white">
							<span
								aria-hidden="true"
								className={`w-2 h-2 rounded-full ${user.online ? 'bg-emerald-400' : 'bg-white/50'}`}
							/>
							<span>{user.online ? 'Online' : 'Recent'}</span>
						</span>
					</div>

					<div className="relative z-10 flex flex-col items-center text-center">
						<div
							aria-hidden="true"
							className={`${
								isMobileLayout ? 'w-[96px] h-[96px] text-[36px]' : 'w-[88px] h-[88px] text-[32px]'
							} rounded-full overflow-hidden flex items-center justify-center font-semibold tracking-tight text-white border border-white/25 bg-white/15 shadow-lg mb-3.5`}
						>
							{user.avatarUrl ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img
									src={user.avatarUrl}
									alt={user.displayName}
									className="w-full h-full object-cover"
								/>
							) : (
								<span>{initial}</span>
							)}
						</div>
						<h2 className="text-[28px] leading-[34px] font-bold tracking-[0.01em] text-white break-words max-w-full">
							{user.displayName}
						</h2>
						<p className="mt-1 text-[14px] font-mono text-white/85">{addr}</p>
					</div>

					<div className="relative z-10 mt-6 grid grid-cols-3 gap-2 max-w-sm mx-auto">
						<button
							type="button"
							onClick={() => openMessagesTo(addr)}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							<MessageCircle aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">message</span>
						</button>
						<button
							type="button"
							onClick={() => openMailTo(addr)}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							<Mail aria-hidden="true" className="w-5 h-5 text-white" />
							<span className="text-[11px] font-medium text-white/95">mail</span>
						</button>
						<button
							type="button"
							onClick={() => handleSaveCloudUserToContacts(user)}
							className="bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition"
						>
							{alreadySaved ? (
								<Check aria-hidden="true" className="w-5 h-5 text-white" />
							) : (
								<UserPlus aria-hidden="true" className="w-5 h-5 text-white" />
							)}
							<span className="text-[11px] font-medium text-white/95">
								{alreadySaved ? 'saved' : 'save'}
							</span>
						</button>
					</div>
				</div>

				<div
					className={`px-4 pt-4 space-y-3 max-w-2xl mx-auto ${
						isMobileLayout
							? 'pb-[max(env(safe-area-inset-bottom),2rem)]'
							: 'pb-8'
					}`}
				>
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>iLmi address</div>
						<button
							type="button"
							onClick={() => openMailTo(addr)}
							className="text-[17px] leading-[22px] font-mono text-ios-blue hover:underline text-left select-text break-all"
						>
							{addr}
						</button>
					</div>

					<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
						<button
							type="button"
							onClick={() => openMessagesTo(addr)}
							className={`w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition border-b ${dividerColor} ${
								darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
							}`}
						>
							Send Live Message
						</button>
						<button
							type="button"
							onClick={() => openMailTo(addr)}
							className={`w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition ${
								darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
							}`}
						>
							Send Live Mail
						</button>
					</div>
				</div>
			</div>
		);
	};

	const renderEmptyDetail = () => (
		<div
			className={`flex-1 flex flex-col items-center justify-center p-8 text-center ${
				darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'
			}`}
		>
			<div
				className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 ${
					darkMode ? 'bg-[#1c1c1e] text-[#8e8e93]' : 'bg-[#e5e5ea] text-[#6e6e73]'
				}`}
			>
				<User aria-hidden="true" className="w-8 h-8" />
			</div>
			<p className="text-[17px] font-semibold">No Contact Selected</p>
			<p className={`text-[14px] mt-1 max-w-xs ${subtleText}`}>
				Select a contact from the list or add a new contact to get started.
			</p>
			<button
				type="button"
				onClick={openAddModal}
				className="mt-4 px-4 py-2 rounded-full bg-ios-blue text-white text-[14px] font-medium hover:opacity-90 active:scale-[0.98] transition"
			>
				Add Contact
			</button>
		</div>
	);

	const renderSearchInput = (inputId: string) => (
		<div className="relative">
			<Search
				aria-hidden="true"
				className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subtleText}`}
			/>
			<input
				id={inputId}
				type="search"
				value={searchQuery}
				onChange={e => setSearchQuery(e.target.value)}
				placeholder="Search"
				aria-label="Search contacts"
				className={`w-full h-9 rounded-[10px] pl-9 pr-8 text-[17px] @xl:text-[14px] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden transition ${searchBg}`}
			/>
			{searchQuery.length > 0 && (
				<button
					type="button"
					onClick={() => setSearchQuery('')}
					aria-label="Clear search"
					className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full ${subtleText} hover:opacity-80`}
				>
					<X aria-hidden="true" className="w-3.5 h-3.5" />
				</button>
			)}
		</div>
	);

	const renderMyCardRow = (contact: Contact, isMobileLayout: boolean) => {
		const [gradFrom, gradTo] = parseAvatarGradient(contact.avatarColor);
		const isSelected = !isMobileLayout && selectedId === contact.id;
		return (
			<button
				type="button"
				onClick={() => handleSelectContact(contact.id, isMobileLayout)}
				className={`w-full flex items-center gap-3 text-left transition active:scale-[0.99] ${
					isMobileLayout
						? `pl-4 pr-7 py-3 border-b ${dividerColor} ${
								darkMode ? 'hover:bg-[#1c1c1e]' : 'hover:bg-[#f2f2f7]'
							}`
						: `px-3 py-2.5 rounded-lg ${
								isSelected
									? 'bg-ios-blue text-white'
									: darkMode
										? 'hover:bg-white/[0.06]'
										: 'hover:bg-black/[0.05]'
							}`
				}`}
			>
				<div
					aria-hidden="true"
					className={`${
						isMobileLayout ? 'w-[52px] h-[52px] text-[19px]' : 'w-10 h-10 text-[15px]'
					} rounded-full shrink-0 flex items-center justify-center font-semibold text-white shadow-sm`}
					style={{
						backgroundImage: `linear-gradient(145deg, ${gradFrom}, ${gradTo})`,
					}}
				>
					{getInitials(contact)}
				</div>
				<div className="min-w-0 flex-1">
					<div
						className={`${
							isMobileLayout ? 'text-[18px]' : 'text-[14px]'
						} font-semibold truncate`}
					>
						{getFullName(contact)}
					</div>
					<div
						className={`${isMobileLayout ? 'text-[13px]' : 'text-[12px]'} ${
							isSelected ? 'text-white/80' : subtleText
						}`}
					>
						My Card
					</div>
				</div>
				{isMobileLayout && (
					<ChevronRight
						aria-hidden="true"
						className={`w-4 h-4 shrink-0 ${subtleText}`}
					/>
				)}
			</button>
		);
	};

	const renderListEmptyState = () => {
		const hasQuery = searchQuery.trim().length > 0;
		return (
			<div className="px-6 py-12 text-center">
				<p className="text-[16px] font-semibold">
					{hasQuery ? 'No Results' : 'No Contacts'}
				</p>
				<p className={`text-[13px] mt-1 ${subtleText}`}>
					{hasQuery
						? `No contacts matched "${searchQuery.trim()}".`
						: 'Tap + to add your first contact.'}
				</p>
				{!hasQuery && (
					<button
						type="button"
						onClick={openAddModal}
						className="mt-4 px-4 py-1.5 rounded-full bg-ios-blue text-white text-[13px] font-medium hover:opacity-90 active:scale-[0.98] transition"
					>
						Add Contact
					</button>
				)}
			</div>
		);
	};

	const renderModal = () => {
		if (!isModalOpen) return null;
		return (
			<ContactEditorSheet
				isEditing={modalMode === 'edit'}
				darkMode={darkMode}
				dividerColor={dividerColor}
				dialogRef={dialogRef}
				firstNameInputRef={firstNameInputRef}
				form={form}
				setForm={setForm}
				errorMessage={modalSaveError ?? formError}
				onClose={closeModal}
				onSubmit={handleFormSubmit}
			/>
		);
	};

	if (!mounted) {
		return (
			<div
				className={`contacts-app @container w-full h-full flex flex-col overflow-hidden font-sans select-none ${bgCanvas}`}
			>
				<div className="p-4 space-y-3 animate-pulse">
					<div
						className={`h-8 w-36 rounded-lg ${
							darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'
						}`}
					/>
					<div
						className={`h-9 w-full rounded-[10px] ${
							darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'
						}`}
					/>
					<div
						className={`h-16 w-full rounded-xl ${
							darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'
						}`}
					/>
				</div>
			</div>
		);
	}

	return (
		<div
			className={`contacts-app @container relative w-full h-full flex flex-col overflow-hidden font-sans select-none ${bgCanvas}`}
		>
			{/* MOBILE (< @xl): Authentic iOS 26 Contacts */}
			<div className="flex flex-col flex-1 min-h-0 @xl:hidden">
				{mobileView === 'detail' && selectedCloudUser ? (
					<div key="cloud-detail" className="ios-push-right flex flex-col flex-1 min-h-0">
						{renderCloudUserDetail(selectedCloudUser, true)}
					</div>
				) : mobileView === 'detail' && selectedContact ? (
					<div key={`detail-${selectedContact.id}`} className="ios-push-right flex flex-col flex-1 min-h-0">
						{renderContactDetail(selectedContact, true)}
					</div>
				) : mobileView === 'lists' ? (
					<div
						key="lists"
						className={`ios-push-left flex flex-col flex-1 min-h-0 ${
							darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'
						}`}
					>
						{/* iOS Lists Top Bar */}
						<div className="shrink-0 px-4 pt-2 pb-2">
							<div className="flex items-center justify-end h-9">
								<button
									type="button"
									onClick={() => setMobileView('list')}
									className="text-ios-blue text-[17px] font-semibold hover:opacity-75 active:scale-[0.98] transition"
								>
									Done
								</button>
							</div>
							<h1 className="text-ios-large-title tracking-tight mt-0.5">Lists</h1>
						</div>

						{/* iOS Lists Grouped Rows */}
						<div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-[max(env(safe-area-inset-bottom),2rem)] space-y-6">
							<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
								<button
									type="button"
									onClick={() => {
										setActiveList('all');
										setMobileView('list');
									}}
									className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${
										darkMode
											? 'hover:bg-white/[0.04]'
											: 'hover:bg-black/[0.03]'
									}`}
								>
									<span className="flex items-center gap-3 min-w-0">
										<Users
											aria-hidden="true"
											className="w-5 h-5 text-ios-blue shrink-0"
										/>
										<span className="text-[17px] font-normal truncate">
											All Contacts
										</span>
									</span>
									<span className="flex items-center gap-2 shrink-0">
										{activeList === 'all' && (
											<Check
												aria-hidden="true"
												className="w-4 h-4 text-ios-blue"
											/>
										)}
										<span className={`text-[17px] ${subtleText}`}>
											{contacts.length}
										</span>
										<ChevronRight
											aria-hidden="true"
											className={`w-4 h-4 ${subtleText}`}
										/>
									</span>
								</button>
							</div>

							<div>
								<div
									className={`px-4 mb-1.5 text-[13px] font-normal uppercase tracking-wide ${subtleText}`}
								>
									iCloud
								</div>
								<div className={`${cardBg} rounded-[14px] overflow-hidden divide-y ${darkMode ? 'divide-[#38383a]' : 'divide-[#c6c6c8]/60'}`}>
									<button
										type="button"
										onClick={() => {
											setActiveList('icloud');
											setMobileView('list');
										}}
										className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${
											darkMode
												? 'hover:bg-white/[0.04]'
												: 'hover:bg-black/[0.03]'
										}`}
									>
										<span className="flex items-center gap-3 min-w-0">
											<Cloud
												aria-hidden="true"
												className="w-5 h-5 text-ios-blue shrink-0"
											/>
											<span className="text-[17px] font-normal truncate">
												All iCloud
											</span>
										</span>
										<span className="flex items-center gap-2 shrink-0">
											{activeList === 'icloud' && (
												<Check
													aria-hidden="true"
													className="w-4 h-4 text-ios-blue"
												/>
											)}
											<span className={`text-[17px] ${subtleText}`}>
												{contacts.length}
											</span>
											<ChevronRight
												aria-hidden="true"
												className={`w-4 h-4 ${subtleText}`}
											/>
										</span>
									</button>
									<button
										type="button"
										onClick={() => {
											setActiveList('ilmi');
											setMobileView('list');
										}}
										className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${
											darkMode
												? 'hover:bg-white/[0.04]'
												: 'hover:bg-black/[0.03]'
										}`}
									>
										<span className="flex items-center gap-3 min-w-0">
											<Globe
												aria-hidden="true"
												className="w-5 h-5 text-ios-blue shrink-0"
											/>
											<span className="text-[17px] font-normal truncate">
												iLmi Cloud
											</span>
										</span>
										<span className="flex items-center gap-2 shrink-0">
											{activeList === 'ilmi' && (
												<Check
													aria-hidden="true"
													className="w-4 h-4 text-ios-blue"
												/>
											)}
											<span className={`text-[17px] ${subtleText}`}>
												{cloudUsers.length}
											</span>
											<ChevronRight
												aria-hidden="true"
												className={`w-4 h-4 ${subtleText}`}
											/>
										</span>
									</button>
								</div>
							</div>
						</div>
					</div>
				) : (
					<div key="list" className={`motion-fast-enter relative flex flex-col flex-1 min-h-0 ${listBg}`}>
						{/* iOS 26 Top Nav Row + Large Title Header */}
						<div
							className={`shrink-0 px-4 pt-2 pb-2.5 border-b ${dividerColor} ${listBg}`}
						>
							<div className="flex items-center justify-between h-9">
								<button
									type="button"
									onClick={() => setMobileView('lists')}
									className="inline-flex items-center gap-0.5 -ml-1.5 py-1 pr-2 text-ios-blue text-[17px] font-normal hover:opacity-75 active:scale-[0.98] transition"
								>
									<ChevronLeft
										aria-hidden="true"
										className="w-5 h-5"
										strokeWidth={2.2}
									/>
									<span>Lists</span>
								</button>
								<button
									type="button"
									onClick={openAddModal}
									aria-label="Add Contact"
									className="ios-glass-circle w-9 h-9 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition"
								>
									<Plus aria-hidden="true" size={20} strokeWidth={2.2} />
								</button>
							</div>
							<h1 className="text-ios-large-title tracking-tight mt-0.5 mb-2">
								{activeList === 'ilmi'
									? 'iLmi Cloud'
									: activeList === 'icloud'
										? 'All iCloud'
										: 'Contacts'}
							</h1>
							{renderSearchInput('contacts-search-mobile')}
						</div>

						{renderBanner()}

						{/* Scrollable My Card + Live iLmi Directory + Full-bleed Alphabetical Sections */}
						<div className="relative flex-1 min-h-0 flex flex-col">
							<div className="flex-1 min-h-0 overflow-y-auto pb-[max(env(safe-area-inset-bottom),2rem)]">
								{activeList !== 'ilmi' && myCard && renderMyCardRow(myCard, true)}

								{cloudUsers.length > 0 && (
									<div>
										<div
											className={`sticky top-0 z-10 w-full h-[28px] flex items-center justify-between px-4 text-[13px] font-bold border-b ${
												darkMode
													? 'bg-[#1c1c1e] text-ios-blue border-[#38383a]/70'
													: 'bg-[#f2f2f7] text-ios-blue border-[#c6c6c8]/50'
											}`}
										>
											<span>iLmi Cloud (@ilmi.os)</span>
											<span className="text-[11px] font-medium opacity-75">
												{cloudUsers.filter(u => u.online).length} online
											</span>
										</div>
										<div>
											{cloudUsers.map(user => (
												<button
													key={user.handle}
													type="button"
													onClick={() => handleSelectCloudUser(user.handle, true)}
													className={`w-full pl-4 pr-7 py-2.5 flex items-center justify-between text-left border-b ${dividerColor} transition active:scale-[0.99] ${
														darkMode ? 'hover:bg-[#1c1c1e]' : 'hover:bg-[#f2f2f7]'
													}`}
												>
													<div className="flex items-center gap-2.5 min-w-0">
														<span
															aria-hidden="true"
															className={`w-2 h-2 rounded-full shrink-0 ${
																user.online ? 'bg-ios-green' : 'bg-[#8e8e93]/50'
															}`}
														/>
														<div className="min-w-0">
															<div className="text-[16px] font-medium truncate">
																{user.displayName}
															</div>
															<div className={`text-[12px] font-mono truncate ${subtleText}`}>
																@{user.handle}
															</div>
														</div>
													</div>
													<ChevronRight aria-hidden="true" className={`w-4 h-4 shrink-0 ${subtleText}`} />
												</button>
											))}
										</div>
									</div>
								)}

								{sections.length === 0 && !myCard ? (
									renderListEmptyState()
								) : (
									<div>
										{sections.map(section => (
											<div
												key={section.letter}
												ref={node => {
													if (node) {
														mobileSectionRefs.current.set(
															section.letter,
															node
														);
													} else {
														mobileSectionRefs.current.delete(
															section.letter
														);
													}
												}}
											>
												<div
													className={`sticky top-0 z-10 w-full h-[28px] flex items-center px-4 text-[15px] font-bold border-b ${
														darkMode
															? 'bg-[#1c1c1e] text-white/90 border-[#38383a]/70'
															: 'bg-[#f2f2f7] text-[#1c1c1e] border-[#c6c6c8]/50'
													}`}
												>
													{section.letter}
												</div>
												<div>
													{section.contacts.map((contact, idx) => {
														const isLast =
															idx === section.contacts.length - 1;
														return (
															<button
																key={contact.id}
																type="button"
																onClick={() =>
																	handleSelectContact(
																		contact.id,
																		true
																	)
																}
																className={`relative w-full pl-4 pr-7 py-2.5 flex items-center justify-between text-left transition active:scale-[0.99] ${
																	darkMode
																		? 'hover:bg-[#1c1c1e]'
																		: 'hover:bg-[#f2f2f7]'
																}`}
															>
																<span className="text-[17px] leading-[22px] truncate">
																	{renderContactListName(contact)}
																</span>
																{!isLast && (
																	<span
																		aria-hidden="true"
																		className={`pointer-events-none absolute bottom-0 left-4 right-0 h-px ${
																			darkMode
																				? 'bg-[#38383a]'
																				: 'bg-[#c6c6c8]/70'
																		}`}
																	/>
																)}
															</button>
														);
													})}
												</div>
											</div>
										))}
									</div>
								)}
							</div>

							{/* Overlaid Right-edge A-Z Quick-Jump Index */}
							{sections.length > 0 && (
								<nav
									aria-label="Alphabetical index"
									className="absolute right-1 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center justify-center"
								>
									{ALPHABET_INDEX.map(letter => {
										const hasSection = availableLetters.has(letter);
										return (
											<button
												key={letter}
												type="button"
												disabled={!hasSection}
												onClick={() =>
													handleJumpToLetter(letter, 'mobile')
												}
												className={`w-4 h-[14px] text-[10px] leading-none font-semibold flex items-center justify-center rounded transition ${
													hasSection
														? 'text-ios-blue hover:bg-ios-blue/15'
														: 'text-[#8e8e93]/35 cursor-default'
												}`}
											>
												{letter}
											</button>
										);
									})}
								</nav>
							)}
						</div>
					</div>
				)}
			</div>

			{/* DESKTOP (>= @xl): Authentic macOS Contacts 2-Pane Split */}
			<div className="hidden @xl:flex flex-1 min-h-0">
				{/* Left 260px Sidebar */}
				<aside
					className={`w-[260px] shrink-0 flex flex-col min-h-0 border-r ${sidebarBg}`}
				>
					<div className={`px-3 pt-3 pb-2.5 border-b ${dividerColor} space-y-2.5`}>
						<div className="flex items-center justify-between">
							<h1 className="text-[18px] font-bold tracking-tight">Contacts</h1>
							<button
								type="button"
								onClick={openAddModal}
								aria-label="Add Contact"
								className={`w-7 h-7 rounded-md flex items-center justify-center text-ios-blue transition active:scale-[0.95] ${
									darkMode ? 'hover:bg-white/10' : 'hover:bg-black/5'
								}`}
							>
								<Plus aria-hidden="true" className="w-4 h-4" strokeWidth={2.4} />
							</button>
						</div>
						{renderSearchInput('contacts-search-desktop')}
					</div>

					<div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-2">
						{myCard && (
							<div className={`pb-2 border-b ${dividerColor}`}>
								{renderMyCardRow(myCard, false)}
							</div>
						)}

						{cloudUsers.length > 0 && (
							<div className={`pb-2 border-b ${dividerColor} space-y-1`}>
								<div className="px-2.5 py-0.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ios-blue">
									<span>iLmi Cloud</span>
									<span className="font-normal opacity-80">
										{cloudUsers.filter(u => u.online).length} online
									</span>
								</div>
								<div className="space-y-0.5">
									{cloudUsers.map(user => {
										const isSelected = selectedCloudHandle === user.handle;
										return (
											<button
												key={user.handle}
												type="button"
												onClick={() => handleSelectCloudUser(user.handle, false)}
												className={`w-full px-2.5 py-1.5 rounded-md text-left transition active:scale-[0.99] flex items-center justify-between gap-2 ${
													isSelected
														? 'bg-ios-blue text-white font-medium'
														: darkMode
															? 'text-white/90 hover:bg-white/[0.06]'
															: 'text-[#1c1c1e] hover:bg-black/[0.05]'
												}`}
											>
												<span className="flex items-center gap-2 min-w-0">
													<span
														aria-hidden="true"
														className={`w-1.5 h-1.5 rounded-full shrink-0 ${
															user.online
																? isSelected
																	? 'bg-white'
																	: 'bg-ios-green'
																: 'bg-[#8e8e93]/60'
														}`}
													/>
													<span className="text-[13px] truncate">{user.displayName}</span>
												</span>
												<span
													className={`text-[10px] font-mono shrink-0 ${
														isSelected ? 'text-white/80' : subtleText
													}`}
												>
													@{user.handle}
												</span>
											</button>
										);
									})}
								</div>
							</div>
						)}

						{sections.length === 0 && !myCard ? (
							renderListEmptyState()
						) : (
							<div className="space-y-2">
								{sections.map(section => (
									<div
										key={section.letter}
										ref={node => {
											if (node) {
												desktopSectionRefs.current.set(
													section.letter,
													node
												);
											} else {
												desktopSectionRefs.current.delete(section.letter);
											}
										}}
									>
										<div
											className={`px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${subtleText}`}
										>
											{section.letter}
										</div>
										<div className="space-y-0.5 mt-0.5">
											{section.contacts.map(contact => {
												const isSelected = selectedId === contact.id;
												return (
													<button
														key={contact.id}
														type="button"
														onClick={() =>
															handleSelectContact(contact.id, false)
														}
														className={`w-full px-2.5 py-1.5 rounded-md text-left text-[14px] truncate transition active:scale-[0.99] ${
															isSelected
																? 'bg-ios-blue text-white font-medium'
																: darkMode
																	? 'text-white/90 hover:bg-white/[0.06]'
																	: 'text-[#1c1c1e] hover:bg-black/[0.05]'
														}`}
													>
														{getFullName(contact)}
													</button>
												);
											})}
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					<div
						className={`px-3 py-2 border-t text-[11px] text-center ${dividerColor} ${subtleText}`}
					>
						{contacts.length} {contacts.length === 1 ? 'Card' : 'Cards'}
					</div>
				</aside>

				{/* Right Detail Pane */}
				<section className="flex-1 min-w-0 flex flex-col min-h-0">
					{selectedCloudUser
						? renderCloudUserDetail(selectedCloudUser, false)
						: selectedContact
							? renderContactDetail(selectedContact, false)
							: renderEmptyDetail()}
				</section>
			</div>

			{renderModal()}
		</div>
	);
}
