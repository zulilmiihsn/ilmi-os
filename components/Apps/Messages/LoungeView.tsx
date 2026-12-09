'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, ChevronLeft, Globe, Mail, MessageSquare, Users } from 'lucide-react';
import { useCloudStore } from '@/stores/cloud';
import {
	buildDirectoryUsers,
	formatIlmiAddress,
	type TapbackKind,
} from '@/utils/ilmiCloud/protocol';
import { triggerHaptic } from '@/utils/haptic';
import { avatarGradient, formatMessageTime, initials } from './conversations';
import { TapbackBadges, TapbackPicker, TypingBubble } from './TapbackBar';

interface LoungeViewProps {
	onBack: () => void;
	onStartDm: (peerAddress: string) => void;
}

const EMPTY_TYPING: readonly string[] = [];

export function LoungeView({ onBack, onStartDm }: LoungeViewProps) {
	const handle = useCloudStore(s => s.handle);
	const configured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const loungeMessages = useCloudStore(s => s.loungeMessages);
	const reactionsByMessage = useCloudStore(s => s.reactionsByMessage);
	const typingHandles = useCloudStore(s => s.typingByThread['lounge'] ?? EMPTY_TYPING);
	const sendLoungeMessage = useCloudStore(s => s.sendLoungeMessage);
	const toggleReaction = useCloudStore(s => s.toggleReaction);
	const sendTyping = useCloudStore(s => s.sendTyping);
	const openMailTo = useCloudStore(s => s.openMailTo);
	const markLoungeRead = useCloudStore(s => s.markLoungeRead);

	const [draft, setDraft] = useState('');
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showPeople, setShowPeople] = useState(false);
	const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
	const [selectedSender, setSelectedSender] = useState<string | null>(null);
	const scrollRef = useRef<HTMLDivElement>(null);

	const directoryUsers = useMemo(
		() => buildDirectoryUsers(onlinePeers, directory, handle),
		[onlinePeers, directory, handle]
	);

	useEffect(() => {
		markLoungeRead();
	}, [markLoungeRead, loungeMessages.length]);

	useEffect(() => {
		const el = scrollRef.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [loungeMessages.length, typingHandles.length]);

	const handleSend = async () => {
		const text = draft.trim();
		if (!text || sending) return;
		triggerHaptic('medium');
		setError(null);
		setSending(true);
		try {
			const res = await sendLoungeMessage(text);
			if (!res.ok) {
				setError(res.error ?? 'Could not post message.');
				return;
			}
			setDraft('');
		} finally {
			setSending(false);
		}
	};

	const handleReact = (messageId: string, kind: TapbackKind) => {
		triggerHaptic('light');
		setActiveReactionMsgId(null);
		void toggleReaction(messageId, kind);
	};

	return (
		<>
			{/* Header */}
			<div className="pt-2.5 px-2 pb-2 shrink-0 border-b border-black/5 dark:border-white/10 bg-white/85 dark:bg-black/85 backdrop-blur-xl @xl:bg-transparent dark:@xl:bg-transparent @xl:backdrop-blur-none @xl:min-h-[46px] @xl:py-2 @xl:px-3.5 @xl:border-black/8 dark:@xl:border-white/10">
				<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 @xl:flex @xl:items-center @xl:justify-between">
					<button
						type="button"
						onClick={onBack}
						aria-label="Back to messages"
						className="@xl:hidden justify-self-start ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[15px] leading-none font-semibold text-ios-blue active:scale-95 transition-transform"
					>
						<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} className="-ml-0.5" />
						<span aria-hidden="true">Back</span>
					</button>
					<div className="justify-self-center flex flex-col items-center gap-0.5 min-w-0 @xl:flex-row @xl:gap-2">
						<span
							aria-hidden="true"
							className="w-9 h-9 @xl:w-7 @xl:h-7 rounded-full bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-white flex items-center justify-center shrink-0 shadow-xs"
						>
							<Globe aria-hidden="true" className="w-[17px] h-[17px] @xl:w-3.5 @xl:h-3.5" />
						</span>
						<div className="min-w-0 text-center @xl:text-left">
							<p className="text-[12px] @xl:text-[13px] font-medium @xl:font-semibold leading-tight truncate">
								iLmi Lounge
							</p>
							<p className="text-[10px] @xl:text-[11px] text-[#8e8e93] leading-tight truncate">
								{configured
									? `${onlinePeers.length + 1} online · ${directoryUsers.length + 1} visitors`
									: 'Public room · Local preview'}
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setShowPeople(prev => !prev);
						}}
						aria-expanded={showPeople}
						aria-label="Toggle iLmi directory"
						className={`justify-self-end inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] @xl:min-h-0 @xl:px-2.5 @xl:py-1 rounded-full text-[13px] @xl:text-[11px] font-medium transition-colors active:scale-95 ${
							showPeople
								? 'bg-ios-blue text-white'
								: 'bg-black/6 dark:bg-white/10 text-gray-700 dark:text-gray-200 hover:bg-black/10 dark:hover:bg-white/15'
						}`}
					>
						<Users aria-hidden="true" className="w-3.5 h-3.5 @xl:w-3 @xl:h-3" />
						<span>People</span>
					</button>
				</div>

				{showPeople && (
					<div className="mt-2.5 pt-2 border-t border-black/5 dark:border-white/10 max-h-40 overflow-y-auto space-y-1.5">
						{directoryUsers.length === 0 ? (
							<p className="text-xs @xl:text-[11px] text-[#8e8e93] px-1">
								No other @ilmi.os visitors yet. Open this site on another device or browser to chat
								live.
							</p>
						) : (
							directoryUsers.map(user => {
								const addr = formatIlmiAddress(user.handle);
								return (
									<div
										key={user.handle}
										className="flex items-center justify-between gap-2 px-2.5 py-1.5 @xl:px-2 @xl:py-1 rounded-lg bg-black/[0.03] dark:bg-white/[0.05]"
									>
										<div className="flex items-center gap-2 min-w-0">
											<span
												aria-hidden="true"
												className={`w-2 h-2 rounded-full shrink-0 ${
													user.online ? 'bg-ios-green' : 'bg-[#8e8e93]/50'
												}`}
											/>
											<div className="min-w-0">
												<p className="text-sm @xl:text-xs font-medium truncate">
													{user.displayName}
												</p>
												<p className="text-[11px] @xl:text-[10px] font-mono text-[#8e8e93] truncate">
													{addr}
												</p>
											</div>
										</div>
										<div className="flex items-center gap-1.5 @xl:gap-1 shrink-0">
											<button
												type="button"
												onClick={() => onStartDm(addr)}
												aria-label={`Message ${addr}`}
												className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 @xl:min-h-0 @xl:px-2 @xl:py-1 rounded-lg @xl:rounded-md bg-ios-blue/12 text-ios-blue text-[13px] @xl:text-[11px] font-medium hover:bg-ios-blue/20 active:scale-95"
											>
												<MessageSquare
													aria-hidden="true"
													className="w-3.5 h-3.5 @xl:w-[11px] @xl:h-[11px]"
												/>
												<span>DM</span>
											</button>
											<button
												type="button"
												onClick={() => openMailTo(addr)}
												aria-label={`Email ${addr}`}
												className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 @xl:min-h-0 @xl:px-2 @xl:py-1 rounded-lg @xl:rounded-md bg-black/6 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-[13px] @xl:text-[11px] font-medium hover:bg-black/10 dark:hover:bg-white/15 active:scale-95"
											>
												<Mail
													aria-hidden="true"
													className="w-3.5 h-3.5 @xl:w-[11px] @xl:h-[11px]"
												/>
												<span>Mail</span>
											</button>
										</div>
									</div>
								);
							})
						)}
					</div>
				)}
			</div>

			{/* Messages Feed */}
			<div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-3 pb-24 @xl:px-5 @xl:py-4">
				{loungeMessages.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full text-center text-[#8e8e93] px-6">
						<Globe aria-hidden="true" size={28} className="mb-2 opacity-50" />
						<p className="text-sm font-semibold mb-1 text-black/80 dark:text-white/85">
							Welcome to iLmi Lounge
						</p>
						<p className="text-xs max-w-[280px]">
							{configured
								? 'Say hello to other visitors. Click any username to jump into a private DM or send Mail.'
								: 'Configure Supabase env keys to chat live with all visitors in iLmi Lounge.'}
						</p>
					</div>
				) : (
					loungeMessages.map(m => {
						const fromMe = m.fromHandle.toLowerCase() === handle.toLowerCase();
						const reactionId = `lounge:${m.id}`;
						const reactions = reactionsByMessage[reactionId] ?? [];
						const myReaction =
							reactions.find(r => r.fromHandle.toLowerCase() === handle.toLowerCase())?.reaction ??
							null;
						const senderAddr = formatIlmiAddress(m.fromHandle);
						const showPicker = activeReactionMsgId === reactionId;
						const showActions = selectedSender === m.id && !fromMe;

						return (
							<div
								key={m.id}
								className={`flex flex-col mt-3 ${fromMe ? 'items-end' : 'items-start'}`}
							>
								{!fromMe && (
									<div className="flex items-center gap-1.5 mb-1 pl-1">
										<span
											aria-hidden="true"
											className={`w-4 h-4 rounded-full bg-gradient-to-br ${avatarGradient(m.fromHandle)} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
										>
											{initials(m.fromName)}
										</span>
										<button
											type="button"
											onClick={() => setSelectedSender(prev => (prev === m.id ? null : m.id))}
											className="text-[11px] font-medium text-[#8e8e93] hover:text-ios-blue transition-colors"
										>
											{m.fromName} <span className="font-mono opacity-75">@{m.fromHandle}</span>
										</button>
										<span className="text-[10px] text-[#8e8e93]/70">
											{formatMessageTime(m.createdAt)}
										</span>
									</div>
								)}

								{showActions && (
									<div className="flex items-center gap-1.5 mb-1.5 pl-1">
										<button
											type="button"
											onClick={() => {
												setSelectedSender(null);
												onStartDm(senderAddr);
											}}
											className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 @xl:min-h-0 @xl:px-2 @xl:py-0.5 rounded-full bg-ios-blue text-white text-[13px] @xl:text-[11px] font-medium active:scale-95"
										>
											<MessageSquare aria-hidden="true" className="w-3 h-3 @xl:w-2.5 @xl:h-2.5" />
											<span>DM @{m.fromHandle}</span>
										</button>
										<button
											type="button"
											onClick={() => {
												setSelectedSender(null);
												openMailTo(senderAddr);
											}}
											className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 @xl:min-h-0 @xl:px-2 @xl:py-0.5 rounded-full bg-black/8 dark:bg-white/12 text-black dark:text-white text-[13px] @xl:text-[11px] font-medium active:scale-95"
										>
											<Mail aria-hidden="true" className="w-3 h-3 @xl:w-2.5 @xl:h-2.5" />
											<span>Email</span>
										</button>
									</div>
								)}

								{showPicker && (
									<div className="mb-1">
										<TapbackPicker
											myReaction={myReaction}
											align={fromMe ? 'right' : 'left'}
											onSelect={kind => handleReact(reactionId, kind)}
										/>
									</div>
								)}

								<button
									type="button"
									onClick={() =>
										setActiveReactionMsgId(prev => (prev === reactionId ? null : reactionId))
									}
									title="Click to react"
									className={`text-left max-w-[76%] px-3.5 py-2 text-[15px] leading-[21px] @xl:px-3 @xl:py-1.5 @xl:text-[13.5px] @xl:leading-[19px] whitespace-pre-wrap break-words rounded-[18px] transition-opacity active:opacity-85 ${
										fromMe
											? 'bg-ios-blue text-white rounded-br-md'
											: 'bg-[#e9e9eb] dark:bg-[#2c2c2e] text-black dark:text-white rounded-bl-md'
									}`}
								>
									{m.body}
								</button>

								<TapbackBadges
									reactions={reactions}
									myHandle={handle}
									align={fromMe ? 'right' : 'left'}
									onToggle={kind => handleReact(reactionId, kind)}
								/>
							</div>
						);
					})
				)}
				<TypingBubble handles={typingHandles} />
			</div>

			{/* Floating Liquid Glass Composer on mobile, static macOS composer on @xl: */}
			<div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none @xl:static @xl:inset-auto @xl:z-auto @xl:pointer-events-auto flex flex-col">
				{error && (
					<div
						role="alert"
						className="pointer-events-auto shrink-0 mx-4 mb-1.5 px-3 py-1.5 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 backdrop-blur-md"
					>
						{error}
					</div>
				)}

				{/* Input bar */}
				<div className="ios-floating-dock-inset pb-safe @xl:pb-3 shrink-0 px-3 pt-1.5 @xl:px-4 @xl:py-3 flex items-center gap-2">
					<div className="pointer-events-auto ios-glass-pill @xl:bg-none @xl:shadow-none @xl:backdrop-blur-none flex-1 flex items-center rounded-full pl-4 pr-1.5 py-1 @xl:pl-3.5 @xl:pr-1 @xl:py-0.5 @xl:border @xl:border-black/15 dark:@xl:border-white/20 @xl:bg-transparent min-w-0">
						<input
							type="text"
							value={draft}
							onChange={e => {
								setDraft(e.target.value);
								if (e.target.value.trim()) sendTyping({ kind: 'lounge' });
							}}
							onKeyDown={e => {
								if (e.key === 'Enter') void handleSend();
							}}
							placeholder="Message iLmi Lounge"
							aria-label="Lounge message text"
							className="flex-1 bg-transparent py-1.5 @xl:py-1 text-[17px] @xl:text-[13.5px] outline-none placeholder-gray-500 dark:placeholder-gray-400 min-w-0"
						/>
						<span className="w-8 h-8 @xl:w-7 @xl:h-7 shrink-0 flex items-center justify-center ml-1">
							<button
								type="button"
								onClick={() => void handleSend()}
								disabled={!draft.trim() || sending}
								aria-label="Send lounge message"
								className="w-8 h-8 @xl:w-6 @xl:h-6 rounded-full bg-ios-blue text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40"
							>
								<ArrowUp
									aria-hidden="true"
									className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5"
									strokeWidth={2.5}
								/>
							</button>
						</span>
					</div>
				</div>
			</div>
		</>
	);
}
