'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useSettingsStore } from '@/stores/settings';
import { useNotificationsStore } from '@/stores/notifications';
import {
	CLOUD_MESSAGES_EVENT,
	MESSAGES_DM_EVENT,
	consumePendingMessagesDmTo,
	useCloudStore,
} from '@/stores/cloud';
import {
	buildDirectoryUsers,
	parseIlmiAddress,
	type TapbackKind,
} from '@/utils/ilmiCloud/protocol';
import { triggerHaptic } from '@/utils/haptic';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import {
	addIncomingMessage,
	addMessage,
	createConversation,
	deleteConversations,
	filterConversations,
	loadConversationsResult,
	markRead,
	pickAutoReply,
	saveConversations,
	type Conversation,
} from './conversations';
import { ConversationListView } from './ConversationListView';
import { ChatView } from './ChatView';
import { LoungeView } from './LoungeView';

type View = { name: 'list' } | { name: 'chat'; id: string } | { name: 'new' } | { name: 'lounge' };

export default function Messages() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const cloudHandle = useCloudStore(s => s.handle);
	const cloudConfigured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const loungeUnread = useCloudStore(s => s.loungeUnread);
	const reactionsByMessage = useCloudStore(s => s.reactionsByMessage);
	const typingByThread = useCloudStore(s => s.typingByThread);
	const sendTyping = useCloudStore(s => s.sendTyping);
	const toggleReaction = useCloudStore(s => s.toggleReaction);
	const openMailTo = useCloudStore(s => s.openMailTo);
	const markLoungeRead = useCloudStore(s => s.markLoungeRead);
	const [convos, setConvos] = useState<Conversation[]>([]);
	const [view, setView] = useState<View>({ name: 'list' });
	const [returningToList, setReturningToList] = useState(false);
	const [query, setQuery] = useState('');
	const [draft, setDraft] = useState('');
	const [draftTo, setDraftTo] = useState('');
	const [recipientError, setRecipientError] = useState<string | null>(null);
	const [sendingCloud, setSendingCloud] = useState(false);
	const [persistError, setPersistError] = useState(false);
	const chatScrollRef = useRef<HTMLDivElement>(null);
	const replyTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
	const storageCorruptedRef = useRef(false);
	const convosRef = useRef<Conversation[]>([]);

	useEffect(() => {
		const { conversations, corrupted } = loadConversationsResult();
		storageCorruptedRef.current = corrupted;
		convosRef.current = conversations;
		setConvos(conversations);
		if (corrupted) setPersistError(true);

		const onCloudUpdate = () => {
			if (storageCorruptedRef.current) return;
			const refreshed = loadConversationsResult();
			if (!refreshed.corrupted) {
				convosRef.current = refreshed.conversations;
				setConvos(refreshed.conversations);
			}
		};
		window.addEventListener(CLOUD_MESSAGES_EVENT, onCloudUpdate);

		const openDmTarget = (addr: string) => {
			const peerHandle = parseIlmiAddress(addr);
			const existing = peerHandle
				? convosRef.current.find(
						c => c.id === `cloud:${peerHandle}` || parseIlmiAddress(c.name) === peerHandle
					)
				: null;
			setDraft('');
			setRecipientError(null);
			if (existing) {
				setView({ name: 'chat', id: existing.id });
			} else {
				setDraftTo(addr);
				setView({ name: 'new' });
			}
		};

		const onDmEvent = (e: Event) => {
			const addr = (e as CustomEvent<string>).detail;
			if (typeof addr === 'string' && addr.trim()) {
				openDmTarget(addr.trim());
			}
		};
		window.addEventListener(MESSAGES_DM_EVENT, onDmEvent);

		const pendingDm = consumePendingMessagesDmTo();
		if (pendingDm) {
			openDmTarget(pendingDm);
		}

		if (useCloudStore.getState().configured) {
			void useCloudStore.getState().syncNow();
		}

		const timers = replyTimersRef.current;
		return () => {
			window.removeEventListener(CLOUD_MESSAGES_EVENT, onCloudUpdate);
			window.removeEventListener(MESSAGES_DM_EVENT, onDmEvent);
			timers.forEach(t => clearTimeout(t));
			timers.length = 0;
		};
	}, []);

	const persist = (next: Conversation[]) => {
		convosRef.current = next;
		setConvos(next);
		if (storageCorruptedRef.current || !saveConversations(next)) {
			setPersistError(true);
		}
	};

	const scheduleReply = (convoId: string, contactName: string, sentText: string) => {
		const timer = setTimeout(() => {
			const reply = pickAutoReply(contactName, sentText);
			const updated = addIncomingMessage(convosRef.current, convoId, reply);
			persist(updated);
			useNotificationsStore.getState().addNotification({
				appId: 'messages',
				appName: 'Messages',
				appIcon: '/media/Message.webp',
				title: contactName,
				message: reply,
				time: 'now',
				unread: true,
			});
		}, 2200);
		replyTimersRef.current.push(timer);
	};

	const openConvo = (id: string) => {
		triggerHaptic('light');
		persist(markRead(convos, id));
		setDraft('');
		setRecipientError(null);
		setReturningToList(false);
		setView({ name: 'chat', id });
	};

	const goBack = () => {
		triggerHaptic('light');
		setDraft('');
		setDraftTo('');
		setRecipientError(null);
		setReturningToList(true);
		setView({ name: 'list' });
	};

	const send = async () => {
		const body = draft.trim();
		if (!body || sendingCloud) return;
		if (view.name === 'new' && !draftTo.trim()) {
			setRecipientError('Enter a recipient name, number, or @ilmi.os handle.');
			return;
		}
		triggerHaptic('medium');
		setRecipientError(null);

		const targetName =
			view.name === 'new'
				? draftTo.trim()
				: (convos.find(c => c.id === (view.name === 'chat' ? view.id : (convos[0]?.id ?? '')))
						?.name ?? '');
		const cloudPeer = parseIlmiAddress(targetName);

		if (cloudPeer) {
			if (!cloudConfigured) {
				setRecipientError(
					'Live @ilmi.os messaging is unavailable because cloud sync is not configured.'
				);
				return;
			}
			setSendingCloud(true);
			try {
				const res = await useCloudStore.getState().sendMessage(cloudPeer, body);
				if (!res.ok) {
					setRecipientError(res.error ?? 'Could not deliver message.');
					return;
				}
				const refreshed = loadConversationsResult();
				if (!refreshed.corrupted) {
					convosRef.current = refreshed.conversations;
					setConvos(refreshed.conversations);
				}
				setView({ name: 'chat', id: `cloud:${cloudPeer}` });
				setDraft('');
				setDraftTo('');
			} finally {
				setSendingCloud(false);
			}
			return;
		}

		if (view.name === 'new') {
			const next = createConversation(convos, draftTo, body);
			if (next.length === convos.length) return;
			persist(next);
			const created = next[0];
			if (created) {
				setView({ name: 'chat', id: created.id });
				scheduleReply(created.id, created.name, body);
			}
		} else {
			const targetId = view.name === 'chat' ? view.id : (convos[0]?.id ?? null);
			if (!targetId) return;
			const target = convos.find(c => c.id === targetId);
			persist(addMessage(convos, targetId, body));
			if (view.name === 'list') {
				setView({ name: 'chat', id: targetId });
			}
			if (target) scheduleReply(target.id, target.name, body);
		}
		setDraft('');
		setDraftTo('');
	};

	const callContact = () => {
		triggerHaptic('medium');
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'phone' }));
	};

	const active = view.name === 'chat' ? (convos.find(c => c.id === view.id) ?? null) : null;
	const desktopActive =
		view.name === 'lounge' ? null : (active ?? (view.name === 'list' ? (convos[0] ?? null) : null));
	const selectedConvoId =
		view.name === 'chat' ? view.id : view.name === 'list' ? (convos[0]?.id ?? null) : null;
	const visible = useMemo(() => filterConversations(convos, query), [convos, query]);
	const directoryUsers = useMemo(
		() => buildDirectoryUsers(onlinePeers, directory, cloudHandle),
		[onlinePeers, directory, cloudHandle]
	);

	const activePeerHandle = desktopActive ? parseIlmiAddress(desktopActive.name) : null;
	const activeTypingHandles = activePeerHandle ? (typingByThread[activePeerHandle] ?? []) : [];

	useEffect(() => {
		const el = chatScrollRef.current;
		if (el && (view.name !== 'list' || desktopActive)) el.scrollTop = el.scrollHeight;
	}, [view, convos, desktopActive, activeTypingHandles.length]);

	const openNewMessage = () => {
		triggerHaptic('light');
		setDraft('');
		setDraftTo('');
		setRecipientError(null);
		setReturningToList(false);
		setView({ name: 'new' });
	};

	const openLounge = () => {
		triggerHaptic('light');
		markLoungeRead();
		setRecipientError(null);
		setReturningToList(false);
		setView({ name: 'lounge' });
	};

	const startDmWithAddress = (peerAddress: string) => {
		triggerHaptic('light');
		const peerHandle = parseIlmiAddress(peerAddress);
		const existing = peerHandle
			? convos.find(c => c.id === `cloud:${peerHandle}` || parseIlmiAddress(c.name) === peerHandle)
			: null;
		setDraft('');
		setRecipientError(null);
		if (existing) {
			persist(markRead(convos, existing.id));
			setView({ name: 'chat', id: existing.id });
		} else {
			setDraftTo(peerAddress);
			setView({ name: 'new' });
		}
	};

	const handleToggleReaction = (messageId: string, kind: TapbackKind) => {
		triggerHaptic('light');
		void toggleReaction(messageId, kind, activePeerHandle ?? undefined);
	};

	const handleDeleteConversations = (ids: ReadonlySet<string>) => {
		if (ids.size === 0) return;
		triggerHaptic('medium');
		persist(deleteConversations(convos, ids));
		if (view.name === 'chat' && ids.has(view.id)) {
			setReturningToList(true);
			setView({ name: 'list' });
		}
	};

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: view.name !== 'list',
		onBack: goBack,
	});

	return (
		<div
			className={`messages-app @container w-full h-full overflow-hidden font-sans select-none transition-colors duration-300 ${
				darkMode ? 'bg-black text-white' : 'bg-white text-black'
			}`}
			onKeyDown={e => {
				if (e.key === 'Escape' && view.name !== 'list') goBack();
			}}
		>
			<div
				className={`w-full h-full flex flex-col overflow-hidden ${
					darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-white'
				}`}
			>
				{persistError && (
					<div
						role="alert"
						className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
					>
						Could not save messages. Storage may be unavailable — changes will be lost on reload.
					</div>
				)}

				<div className="flex-1 min-h-0 flex flex-col @xl:flex-row overflow-hidden">
					{/* Left pane: Conversation list (full width on < @xl in list view, persistent 256px sidebar on @xl:) */}
					<div
						className={`${
							view.name === 'list'
								? returningToList
									? 'flex ios-push-left'
									: 'flex'
								: 'hidden @xl:flex'
						} relative flex-col w-full @xl:w-[256px] @xl:shrink-0 h-full overflow-hidden ${
							darkMode
								? '@xl:bg-[#161618] @xl:border-r @xl:border-white/10'
								: '@xl:bg-[#f5f5f7] @xl:border-r @xl:border-black/10'
						}`}
					>
						<ConversationListView
							visible={visible}
							selectedId={selectedConvoId}
							isLoungeSelected={view.name === 'lounge'}
							loungeUnread={loungeUnread}
							onlineCount={onlinePeers.length}
							query={query}
							setQuery={setQuery}
							onOpenConvo={openConvo}
							onOpenLounge={openLounge}
							onNewMessage={openNewMessage}
							onDeleteConversations={handleDeleteConversations}
						/>
					</div>

					{/* Right pane: Lounge / Chat / Compose (full width on < @xl when active, always visible on @xl:) */}
					<div
						{...edgeSwipeBack}
						className={`${
							view.name !== 'list' ? 'flex ios-push-right' : 'hidden @xl:flex'
						} relative flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden ${
							darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-white'
						}`}
					>
						{view.name === 'lounge' ? (
							<LoungeView onBack={goBack} onStartDm={startDmWithAddress} />
						) : view.name === 'new' || desktopActive ? (
							<ChatView
								scrollRef={chatScrollRef}
								mode={view.name === 'new' ? 'new' : 'chat'}
								active={desktopActive}
								draft={draft}
								setDraft={value => {
									setDraft(value);
									if (view.name !== 'new' && activePeerHandle && value.trim()) {
										sendTyping({ kind: 'dm', toHandle: activePeerHandle });
									}
								}}
								draftTo={draftTo}
								setDraftTo={value => {
									setDraftTo(value);
									if (recipientError && value.trim()) setRecipientError(null);
								}}
								recipientError={recipientError}
								sending={sendingCloud}
								directoryUsers={directoryUsers}
								myHandle={cloudHandle}
								reactionsByMessage={reactionsByMessage}
								typingHandles={activeTypingHandles}
								onToggleReaction={handleToggleReaction}
								onEmailContact={addr => openMailTo(addr)}
								onBack={goBack}
								onSend={() => {
									void send();
								}}
								onCallContact={callContact}
							/>
						) : (
							<div className="flex-1 flex flex-col items-center justify-center px-8 text-center text-[#8e8e93]">
								<p className="text-[15px] font-medium mb-1">No Conversation Selected</p>
								<p className="text-xs">Start a new message using the compose button.</p>
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
