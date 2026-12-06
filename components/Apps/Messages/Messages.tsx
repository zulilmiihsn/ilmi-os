'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useSettingsStore } from '../../../stores/settings';
import { useNotificationsStore } from '../../../stores/notifications';
import { triggerHaptic } from '../../../utils/haptic';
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

type View = { name: 'list' } | { name: 'chat'; id: string } | { name: 'new' };

export default function Messages() {
	const { darkMode } = useSettingsStore();
	const [convos, setConvos] = useState<Conversation[]>([]);
	const [view, setView] = useState<View>({ name: 'list' });
	const [query, setQuery] = useState('');
	const [draft, setDraft] = useState('');
	const [draftTo, setDraftTo] = useState('');
	const [recipientError, setRecipientError] = useState<string | null>(null);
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
		const timers = replyTimersRef.current;
		return () => {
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
		setView({ name: 'chat', id });
	};

	const goBack = () => {
		triggerHaptic('light');
		setDraft('');
		setDraftTo('');
		setRecipientError(null);
		setView({ name: 'list' });
	};

	const send = () => {
		const body = draft.trim();
		if (!body) return;
		if (view.name === 'new' && !draftTo.trim()) {
			setRecipientError('Enter a recipient name or number.');
			return;
		}
		triggerHaptic('medium');
		setRecipientError(null);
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
	const desktopActive = active ?? (view.name === 'list' ? (convos[0] ?? null) : null);
	const selectedConvoId = view.name === 'chat' ? view.id : view.name === 'list' ? (convos[0]?.id ?? null) : null;
	const visible = useMemo(() => filterConversations(convos, query), [convos, query]);

	useEffect(() => {
		const el = chatScrollRef.current;
		if (el && (view.name !== 'list' || desktopActive)) el.scrollTop = el.scrollHeight;
	}, [view, convos, desktopActive]);

	const openNewMessage = () => {
		triggerHaptic('light');
		setDraft('');
		setDraftTo('');
		setRecipientError(null);
		setView({ name: 'new' });
	};

	const handleDeleteConversations = (ids: ReadonlySet<string>) => {
		if (ids.size === 0) return;
		triggerHaptic('medium');
		persist(deleteConversations(convos, ids));
		if (view.name === 'chat' && ids.has(view.id)) {
			setView({ name: 'list' });
		}
	};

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
							view.name === 'list' ? 'flex' : 'hidden @xl:flex'
						} flex-col w-full @xl:w-[256px] @xl:shrink-0 h-full overflow-hidden ${
							darkMode
								? '@xl:bg-[#161618] @xl:border-r @xl:border-white/10'
								: '@xl:bg-[#f5f5f7] @xl:border-r @xl:border-black/10'
						}`}
					>
						<ConversationListView
							visible={visible}
							selectedId={selectedConvoId}
							query={query}
							setQuery={setQuery}
							onOpenConvo={openConvo}
							onNewMessage={openNewMessage}
							onDeleteConversations={handleDeleteConversations}
						/>
					</div>

					{/* Right pane: Chat / Compose (full width on < @xl when chat/new, always visible on @xl:) */}
					<div
						className={`${
							view.name !== 'list' ? 'flex ios-push-right' : 'hidden @xl:flex'
						} flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden ${
							darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-white'
						}`}
					>
						{view.name === 'new' || desktopActive ? (
							<ChatView
								scrollRef={chatScrollRef}
								mode={view.name === 'new' ? 'new' : 'chat'}
								active={desktopActive}
								draft={draft}
								setDraft={setDraft}
								draftTo={draftTo}
								setDraftTo={value => {
									setDraftTo(value);
									if (recipientError && value.trim()) setRecipientError(null);
								}}
								recipientError={recipientError}
								onBack={goBack}
								onSend={send}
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
