import { useState, useEffect, useMemo, useRef } from 'react';
import { generateId } from '@/utils/id';
import { triggerHaptic } from '@/utils/haptic';
import {
	CLOUD_MAILS_EVENT,
	MAIL_COMPOSE_EVENT,
	consumePendingMailComposeTo,
	useCloudStore,
} from '@/stores/cloud';
import { formatIlmiAddress, parseIlmiAddress } from '@/utils/ilmiCloud/protocol';
import type { Email } from './types';
import { MOCK_MAILBOXES_STATIC, loadEmailsResult, saveEmails } from './utils';
import { filterDisplayEmails, getMailboxCounts } from './mailSelectors';

export type ViewState = 'mailboxes' | 'list' | 'detail';

export interface ComposeDraft {
	to?: string;
	subject?: string;
	body?: string;
}

export function useMailState() {
	const [emails, setEmails] = useState<Email[]>([]);
	const [mounted, setMounted] = useState(false);
	const [selectedMailbox, setSelectedMailbox] = useState<string>('all_inboxes');
	const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
	const [isComposeOpen, setIsComposeOpen] = useState(false);
	const [composeDraft, setComposeDraft] = useState<ComposeDraft | null>(null);
	const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set(['gmail']));
	const [searchQuery, setSearchQuery] = useState('');
	const [isUnreadFilterActive, setIsUnreadFilterActive] = useState(false);
	const [isEditing, setIsEditing] = useState(false);

	// Mailboxes hidden in edit mode. Best-effort UI pref hydrated on mount to avoid SSR mismatch.
	const [hiddenMailboxes, setHiddenMailboxes] = useState<string[]>([]);
	const hiddenMailboxesRef = useRef<string[]>([]);
	hiddenMailboxesRef.current = hiddenMailboxes;

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem('ilmi_mail_hidden_v1');
			const parsed: unknown = raw ? JSON.parse(raw) : [];
			if (Array.isArray(parsed)) {
				const loaded = parsed.filter((x): x is string => typeof x === 'string');
				hiddenMailboxesRef.current = loaded;
				setHiddenMailboxes(loaded);
			}
		} catch {
			// Best-effort UI pref: leave stored payload untouched and fall back to showing all mailboxes.
		}
	}, []);

	const toggleHiddenMailbox = (key: string) => {
		triggerHaptic('light');
		const next = hiddenMailboxesRef.current.includes(key)
			? hiddenMailboxesRef.current.filter(k => k !== key)
			: [...hiddenMailboxesRef.current, key];
		hiddenMailboxesRef.current = next;
		setHiddenMailboxes(next);
		try {
			window.localStorage.setItem('ilmi_mail_hidden_v1', JSON.stringify(next));
		} catch {
			console.warn('[Mail] failed to persist hidden mailboxes');
		}
	};

	const [selectedForAction, setSelectedForAction] = useState<Set<string>>(new Set());
	const [currentView, setCurrentView] = useState<ViewState>('mailboxes');
	const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
	const [navCount, setNavCount] = useState(0);
	const [persistError, setPersistError] = useState(false);
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const storageCorruptedRef = useRef(false);
	const emailsRef = useRef<Email[]>([]);
	emailsRef.current = emails;

	// Persist emails and surface storage failures instead of silently dropping them.
	// When stored data was corrupted on load, refuse writes so the raw payload stays recoverable.
	const commitEmails = (updated: Email[]): boolean => {
		if (storageCorruptedRef.current) {
			setPersistError(true);
			return false;
		}
		emailsRef.current = updated;
		setEmails(updated);
		const saved = saveEmails(updated);
		setPersistError(!saved);
		return saved;
	};

	useEffect(() => {
		setMounted(true);
		const loaded = loadEmailsResult();
		emailsRef.current = loaded.emails;
		setEmails(loaded.emails);
		if (loaded.status === 'invalid') {
			storageCorruptedRef.current = true;
			setStorageCorrupted(true);
		}

		const onCloudMails = () => {
			if (storageCorruptedRef.current) return;
			const refreshed = loadEmailsResult();
			if (refreshed.status !== 'invalid') {
				emailsRef.current = refreshed.emails;
				setEmails(refreshed.emails);
			}
		};
		window.addEventListener(CLOUD_MAILS_EVENT, onCloudMails);
		const onComposeTo = (e: Event) => {
			const to = (e as CustomEvent<string>).detail;
			if (typeof to === 'string' && to.trim()) {
				setComposeDraft({ to: to.trim() });
				setIsComposeOpen(true);
			}
		};
		window.addEventListener(MAIL_COMPOSE_EVENT, onComposeTo);

		const pendingTo = consumePendingMailComposeTo();
		if (pendingTo) {
			setComposeDraft({ to: pendingTo });
			setIsComposeOpen(true);
		}

		if (useCloudStore.getState().configured) {
			void useCloudStore.getState().syncNow();
		}
		return () => {
			window.removeEventListener(CLOUD_MAILS_EVENT, onCloudMails);
			window.removeEventListener(MAIL_COMPOSE_EVENT, onComposeTo);
		};
	}, []);

	useEffect(() => {
		setIsEditing(false);
		setSelectedForAction(new Set());
	}, [currentView, selectedMailbox]);

	const mailboxesWithCounts = useMemo(
		() => getMailboxCounts(MOCK_MAILBOXES_STATIC, emails),
		[emails]
	);

	const displayEmails = useMemo(
		() =>
			filterDisplayEmails(emails, {
				mailboxId: selectedMailbox,
				searchQuery,
				unreadOnly: isUnreadFilterActive,
			}),
		[emails, selectedMailbox, searchQuery, isUnreadFilterActive]
	);

	const toggleAccount = (id: string) => {
		triggerHaptic('light');
		const newSet = new Set(expandedAccounts);
		if (newSet.has(id)) newSet.delete(id);
		else newSet.add(id);
		setExpandedAccounts(newSet);
	};

	const navigateToMailbox = (mailboxId: string) => {
		triggerHaptic('light');
		setDirection('forward');
		setNavCount(c => c + 1);
		setSelectedMailbox(mailboxId);
		setCurrentView('list');
		setIsUnreadFilterActive(false);
	};

	const navigateToEmail = (emailId: string) => {
		triggerHaptic('light');
		if (isEditing) {
			const newSet = new Set(selectedForAction);
			if (newSet.has(emailId)) newSet.delete(emailId);
			else newSet.add(emailId);
			setSelectedForAction(newSet);
			return;
		}

		setDirection('forward');
		setNavCount(c => c + 1);
		setSelectedEmailId(emailId);
		setCurrentView('detail');

		const updatedEmails = emails.map(e => (e.id === emailId ? { ...e, read: true } : e));
		commitEmails(updatedEmails);
	};

	const handleBack = () => {
		triggerHaptic('light');
		setDirection('backward');
		setNavCount(c => c + 1);
		if (currentView === 'detail') {
			setCurrentView('list');
			setSelectedEmailId(null);
		} else if (currentView === 'list') {
			setCurrentView('mailboxes');
			setSelectedMailbox('all_inboxes');
		}
	};

	const handleSendEmail = async (
		to: string,
		subject: string,
		body: string
	): Promise<{ ok: boolean; error?: string }> => {
		triggerHaptic('medium');
		const cloudPeer = parseIlmiAddress(to);
		const cloud = useCloudStore.getState();

		if (cloudPeer) {
			if (!cloud.configured) {
				return {
					ok: false,
					error: 'Live @ilmi.os mail is unavailable because cloud sync is not configured.',
				};
			}
			const delivered = await cloud.sendMail(cloudPeer, subject, body);
			if (!delivered.ok) {
				return { ok: false, error: delivered.error ?? 'Could not deliver email.' };
			}
			const sentEmail: Email = {
				id: delivered.record ? `cloud-sent:${delivered.record.id}` : generateId('email'),
				from: formatIlmiAddress(cloud.handle) || 'Me',
				to: formatIlmiAddress(cloudPeer) || to,
				subject: delivered.record?.subject ?? (subject.trim() || '(No Subject)'),
				preview: delivered.record?.body ?? body,
				date: new Date().toLocaleDateString('en-US', {
					month: 'numeric',
					day: 'numeric',
					year: '2-digit',
				}),
				read: true,
				mailbox: 'sent',
			};
			if (!commitEmails([sentEmail, ...emailsRef.current])) {
				return {
					ok: false,
					error: 'Email delivered, but could not save a copy to Sent storage.',
				};
			}
			setIsComposeOpen(false);
			return { ok: true };
		}

		const newEmail: Email = {
			id: generateId('email'),
			from: 'Me',
			to,
			subject,
			preview: body,
			date: new Date().toLocaleDateString('en-US', {
				month: 'numeric',
				day: 'numeric',
				year: '2-digit',
			}),
			read: true,
			mailbox: 'sent',
		};

		let updatedEmails = [newEmail, ...emailsRef.current];
		if (to.toLowerCase().includes('me') || to.toLowerCase().includes('icloud')) {
			const inboxCopy: Email = {
				...newEmail,
				id: generateId('email'),
				from: 'Me',
				mailbox: 'inbox',
				read: false,
			};
			updatedEmails = [inboxCopy, ...updatedEmails];
		}

		if (!commitEmails(updatedEmails)) {
			return { ok: false };
		}
		setIsComposeOpen(false);
		return { ok: true };
	};

	const handleDeleteEmail = (id: string) => {
		const target = emails.find(e => e.id === id);
		if (!target) return;

		const updatedEmails =
			target.mailbox === 'trash'
				? emails.filter(e => e.id !== id)
				: emails.map(e => (e.id === id ? { ...e, mailbox: 'trash' } : e));
		if (commitEmails(updatedEmails) && currentView === 'detail') {
			handleBack();
		}
	};

	const handleArchiveEmail = (id: string) => {
		const updatedEmails = emails.map(e => (e.id === id ? { ...e, mailbox: 'archive' } : e));
		if (commitEmails(updatedEmails) && currentView === 'detail') {
			handleBack();
		}
	};

	const handleBatchDelete = () => {
		if (selectedForAction.size === 0) return;
		triggerHaptic('medium');

		let updatedEmails = [...emails];
		selectedForAction.forEach(id => {
			const target = updatedEmails.find(e => e.id === id);
			if (target) {
				if (target.mailbox === 'trash') {
					updatedEmails = updatedEmails.filter(e => e.id !== id);
				} else {
					updatedEmails = updatedEmails.map(e => (e.id === id ? { ...e, mailbox: 'trash' } : e));
				}
			}
		});

		commitEmails(updatedEmails);
		setIsEditing(false);
		setSelectedForAction(new Set());
	};

	const handleBatchArchive = () => {
		if (selectedForAction.size === 0) return;
		triggerHaptic('light');

		const updatedEmails = emails.map(e =>
			selectedForAction.has(e.id) ? { ...e, mailbox: 'archive' } : e
		);
		commitEmails(updatedEmails);
		setIsEditing(false);
		setSelectedForAction(new Set());
	};

	const handleToggleFlag = (id: string) => {
		triggerHaptic('light');
		const updatedEmails = emails.map(e => (e.id === id ? { ...e, isFlagged: !e.isFlagged } : e));
		commitEmails(updatedEmails);
	};

	const openNewCompose = () => {
		setComposeDraft(null);
		setIsComposeOpen(true);
	};

	const closeCompose = () => {
		setIsComposeOpen(false);
		setComposeDraft(null);
	};

	const handleReply = () => {
		const currentEmail = emails.find(e => e.id === selectedEmailId);
		if (currentEmail) {
			const subject = /^re:/i.test(currentEmail.subject)
				? currentEmail.subject
				: `Re: ${currentEmail.subject}`;
			setComposeDraft({
				to: currentEmail.from,
				subject,
				body: `\n\n--- On ${currentEmail.date}, ${currentEmail.from} wrote:\n> ${currentEmail.preview}`,
			});
			setIsComposeOpen(true);
		}
	};

	const selectedEmailIndex = selectedEmailId
		? displayEmails.findIndex(e => e.id === selectedEmailId)
		: -1;
	const hasPrevEmail = selectedEmailIndex > 0;
	const hasNextEmail = selectedEmailIndex >= 0 && selectedEmailIndex < displayEmails.length - 1;

	const handlePrevEmail = () => {
		if (!hasPrevEmail) return;
		const prev = displayEmails[selectedEmailIndex - 1];
		if (prev) navigateToEmail(prev.id);
	};

	const handleNextEmail = () => {
		if (!hasNextEmail) return;
		const next = displayEmails[selectedEmailIndex + 1];
		if (next) navigateToEmail(next.id);
	};

	const toggleEditMode = () => {
		triggerHaptic('light');
		if (isEditing) {
			setIsEditing(false);
			setSelectedForAction(new Set());
		} else {
			setIsEditing(true);
		}
	};

	const animationClass =
		navCount === 0 ? '' : direction === 'forward' ? 'ios-push-right' : 'ios-push-left';

	return {
		emails,
		mounted,
		selectedMailbox,
		selectedEmailId,
		isComposeOpen,
		composeDraft,
		openNewCompose,
		closeCompose,
		expandedAccounts,
		searchQuery,
		setSearchQuery,
		isUnreadFilterActive,
		setIsUnreadFilterActive,
		isEditing,
		hiddenMailboxes,
		toggleHiddenMailbox,
		selectedForAction,
		currentView,
		persistError,
		storageCorrupted,
		mailboxesWithCounts,
		displayEmails,
		toggleAccount,
		navigateToMailbox,
		navigateToEmail,
		handleBack,
		handleSendEmail,
		handleDeleteEmail,
		handleArchiveEmail,
		handleToggleFlag,
		handleBatchDelete,
		handleBatchArchive,
		handleReply,
		hasPrevEmail,
		hasNextEmail,
		handlePrevEmail,
		handleNextEmail,
		toggleEditMode,
		animationClass,
	};
}
