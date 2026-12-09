'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AlertCircle, User, X } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { useCloudStore } from '@/stores/cloud';
import {
	buildDirectoryUsers,
	formatIlmiAddress,
	type DirectoryUser,
} from '@/utils/ilmiCloud/protocol';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import {
	CONTACTS_CHANGED_EVENT,
	CONTACTS_STORAGE_KEY,
	addContact,
	deleteContact,
	filterContacts,
	formatContactShareText,
	groupContactsAlphabetically,
	loadContactsResult,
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
import { ContactDetailPane } from './ContactDetailPane';
import { CloudUserDetailPane } from './CloudUserDetailPane';
import { ContactsMobileListsView, type ContactsActiveList } from './ContactsMobileListsView';
import { ContactsDesktopSidebar, ContactsMobileListPane } from './ContactsListPane';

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
	const [activeList, setActiveList] = useState<ContactsActiveList>('all');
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

	const myCard = useMemo(() => filteredContacts.find(c => c.isMyCard) ?? null, [filteredContacts]);

	const sections = useMemo(() => groupContactsAlphabetically(filteredContacts), [filteredContacts]);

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

	const bgCanvas = darkMode ? 'bg-[#000000] text-white' : 'bg-[#f2f2f7] text-[#1c1c1e]';
	const listBg = darkMode ? 'bg-[#000000]' : 'bg-[#ffffff]';
	const sidebarBg = darkMode ? 'bg-[#1c1c1e] border-[#38383a]' : 'bg-[#f5f5f7] border-[#d1d1d6]';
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

	const renderContactDetail = (contact: Contact, isMobileLayout: boolean) => (
		<ContactDetailPane
			contact={contact}
			isMobileLayout={isMobileLayout}
			darkMode={darkMode}
			cardBg={cardBg}
			subtleText={subtleText}
			cloudHandle={cloudHandle}
			copiedId={copiedId}
			videoNotice={videoNotice}
			confirmDeleteId={confirmDeleteId}
			banner={renderBanner()}
			onBack={() => {
				setMobileView('list');
				setConfirmDeleteId(null);
				setVideoNotice(null);
			}}
			onEdit={openEditModal}
			onOpenMessagesTo={openMessagesTo}
			onOpenMailTo={openMailTo}
			onVideoAction={handleVideoAction}
			onShareContact={handleShareContact}
			onRequestDelete={setConfirmDeleteId}
			onCancelDelete={() => setConfirmDeleteId(null)}
			onConfirmDelete={handleDeleteContact}
		/>
	);

	const renderCloudUserDetail = (user: DirectoryUser, isMobileLayout: boolean) => {
		const addr = formatIlmiAddress(user.handle);
		const alreadySaved = contacts.some(c => c.email.toLowerCase() === addr.toLowerCase());
		return (
			<CloudUserDetailPane
				user={user}
				isMobileLayout={isMobileLayout}
				darkMode={darkMode}
				cardBg={cardBg}
				dividerColor={dividerColor}
				subtleText={subtleText}
				alreadySaved={alreadySaved}
				onBack={() => setMobileView('list')}
				onOpenMessagesTo={openMessagesTo}
				onOpenMailTo={openMailTo}
				onSaveToContacts={handleSaveCloudUserToContacts}
			/>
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

	const renderModal = () => (
		<ContactEditorSheet
			isOpen={isModalOpen}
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

	const handleMobileBackToList = useCallback(() => {
		setMobileView('list');
	}, []);

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: mobileView !== 'list',
		onBack: handleMobileBackToList,
	});

	if (!mounted) {
		return (
			<div
				className={`contacts-app @container w-full h-full flex flex-col overflow-hidden font-sans select-none ${bgCanvas}`}
			>
				<div className="p-4 space-y-3 animate-pulse">
					<div className={`h-8 w-36 rounded-lg ${darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'}`} />
					<div
						className={`h-9 w-full rounded-[10px] ${darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'}`}
					/>
					<div className={`h-16 w-full rounded-xl ${darkMode ? 'bg-[#1c1c1e]' : 'bg-[#e5e5ea]'}`} />
				</div>
			</div>
		);
	}

	return (
		<div
			className={`contacts-app @container relative w-full h-full flex flex-col overflow-hidden font-sans select-none ${bgCanvas}`}
		>
			{/* MOBILE (< @xl): Authentic iOS 26 Contacts */}
			<div {...edgeSwipeBack} className="flex flex-col flex-1 min-h-0 overflow-x-hidden @xl:hidden">
				{mobileView === 'detail' && selectedCloudUser ? (
					<div
						key="cloud-detail"
						className="ios-push-right flex flex-col flex-1 min-h-0 overflow-x-hidden"
					>
						{renderCloudUserDetail(selectedCloudUser, true)}
					</div>
				) : mobileView === 'detail' && selectedContact ? (
					<div
						key={`detail-${selectedContact.id}`}
						className="ios-push-right flex flex-col flex-1 min-h-0 overflow-x-hidden"
					>
						{renderContactDetail(selectedContact, true)}
					</div>
				) : mobileView === 'lists' ? (
					<ContactsMobileListsView
						key="lists"
						darkMode={darkMode}
						cardBg={cardBg}
						subtleText={subtleText}
						activeList={activeList}
						contactsCount={contacts.length}
						cloudUsersCount={cloudUsers.length}
						onDone={() => setMobileView('list')}
						onSelectList={list => {
							setActiveList(list);
							setMobileView('list');
						}}
					/>
				) : (
					<ContactsMobileListPane
						key="list"
						darkMode={darkMode}
						listBg={listBg}
						dividerColor={dividerColor}
						subtleText={subtleText}
						searchBg={searchBg}
						activeList={activeList}
						searchQuery={searchQuery}
						myCard={myCard}
						cloudUsers={cloudUsers}
						sections={sections}
						banner={renderBanner()}
						onSearchChange={setSearchQuery}
						onOpenLists={() => setMobileView('lists')}
						onAddContact={openAddModal}
						onSelectContact={id => handleSelectContact(id, true)}
						onSelectCloudUser={handle => handleSelectCloudUser(handle, true)}
					/>
				)}
			</div>

			{/* DESKTOP (>= @xl): Authentic macOS Contacts 2-Pane Split */}
			<div className="hidden @xl:flex flex-1 min-h-0">
				<ContactsDesktopSidebar
					darkMode={darkMode}
					sidebarBg={sidebarBg}
					dividerColor={dividerColor}
					subtleText={subtleText}
					searchBg={searchBg}
					searchQuery={searchQuery}
					totalContactsCount={contacts.length}
					selectedId={selectedId}
					selectedCloudHandle={selectedCloudHandle}
					myCard={myCard}
					cloudUsers={cloudUsers}
					sections={sections}
					onSearchChange={setSearchQuery}
					onAddContact={openAddModal}
					onSelectContact={id => handleSelectContact(id, false)}
					onSelectCloudUser={handle => handleSelectCloudUser(handle, false)}
				/>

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
