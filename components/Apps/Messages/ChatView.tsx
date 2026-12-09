'use client';

import { useState, type RefObject } from 'react';
import { ArrowUp, ChevronLeft, Mail, Mic, Phone, Plus, Video } from 'lucide-react';
import {
	formatIlmiAddress,
	isIlmiAddress,
	type DirectoryUser,
	type MessageReaction,
	type TapbackKind,
} from '@/utils/ilmiCloud/protocol';
import { avatarGradient, formatDayLabel, initials, type Conversation } from './conversations';
import { TapbackBadges, TapbackPicker, TypingBubble } from './TapbackBar';

interface ChatViewProps {
	scrollRef: RefObject<HTMLDivElement>;
	mode: 'chat' | 'new';
	active: Conversation | null;
	draft: string;
	setDraft: (draft: string) => void;
	draftTo: string;
	setDraftTo: (to: string) => void;
	recipientError: string | null;
	sending?: boolean;
	directoryUsers?: readonly DirectoryUser[];
	myHandle?: string;
	reactionsByMessage?: Record<string, MessageReaction[]>;
	typingHandles?: readonly string[];
	onToggleReaction?: (messageId: string, kind: TapbackKind) => void;
	onEmailContact?: (address: string) => void;
	onBack: () => void;
	onSend: () => void;
	onCallContact: () => void;
}

export function ChatView({
	scrollRef,
	mode,
	active,
	draft,
	setDraft,
	draftTo,
	setDraftTo,
	recipientError,
	sending = false,
	directoryUsers = [],
	myHandle = '',
	reactionsByMessage = {},
	typingHandles = [],
	onToggleReaction,
	onEmailContact,
	onBack,
	onSend,
	onCallContact,
}: ChatViewProps) {
	const [inputHint, setInputHint] = useState<string | null>(null);
	const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);

	return (
		<>
			{/* Chat header */}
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
					{mode === 'chat' && active ? (
						<span className="justify-self-center flex flex-col items-center gap-0.5 min-w-0 @xl:flex-row @xl:gap-2">
							<span className="hidden @xl:inline text-[13px] text-[#8e8e93] shrink-0">To:</span>
							<span
								aria-hidden="true"
								className={`w-9 h-9 @xl:w-6 @xl:h-6 rounded-full bg-gradient-to-br ${avatarGradient(active.name)} text-white text-[13px] @xl:text-[10px] font-semibold flex items-center justify-center shrink-0 shadow-xs`}
							>
								{initials(active.name)}
							</span>
							<span className="text-[12px] leading-tight @xl:text-[13px] font-medium @xl:font-semibold truncate max-w-[180px] @xl:max-w-none">
								{active.name}
							</span>
							{isIlmiAddress(active.name) && (
								<span className="hidden @xl:inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-ios-blue/12 text-ios-blue shrink-0">
									iLmi Cloud
								</span>
							)}
						</span>
					) : (
						<span className="justify-self-center text-base @xl:text-[13px] font-semibold">
							New Message
						</span>
					)}
					{mode === 'chat' && active ? (
						<div className="justify-self-end flex items-center gap-1 shrink-0">
							{isIlmiAddress(active.name) && onEmailContact && (
								<button
									type="button"
									onClick={() => onEmailContact(active.name)}
									aria-label={`Email ${active.name}`}
									title={`Send Mail to ${active.name}`}
									className="p-2 text-ios-blue active:opacity-50 transition-all @xl:p-1.5 @xl:rounded-md @xl:hover:bg-black/6 dark:@xl:hover:bg-white/10"
								>
									<Mail aria-hidden="true" className="w-[18px] h-[18px] @xl:w-4 @xl:h-4" />
								</button>
							)}
							<button
								type="button"
								onClick={onCallContact}
								aria-label={`Call ${active.name}`}
								className="relative p-2 text-ios-blue active:opacity-50 transition-all after:absolute after:-inset-2 after:content-[''] @xl:after:hidden @xl:p-1.5 @xl:rounded-md @xl:hover:bg-black/6 dark:@xl:hover:bg-white/10"
							>
								<Video aria-hidden="true" className="w-[22px] h-[22px] @xl:hidden" />
								<Phone aria-hidden="true" className="hidden @xl:block w-4 h-4" />
							</button>
						</div>
					) : (
						<span className="justify-self-end w-10 @xl:hidden" aria-hidden="true" />
					)}
				</div>
				{mode === 'new' && (
					<div className="px-2 pt-2 @xl:px-1">
						<div className="flex items-center gap-2">
							<span className="text-sm @xl:text-[13px] text-gray-500 dark:text-gray-400">To:</span>
							<input
								type="text"
								value={draftTo}
								onChange={e => setDraftTo(e.target.value)}
								placeholder="Name, number, or user@ilmi.os"
								aria-label="Recipient"
								autoFocus
								className="flex-1 bg-transparent border-none outline-none text-base @xl:text-[13px] placeholder-gray-500 dark:placeholder-gray-400 min-w-0"
							/>
						</div>
						{directoryUsers.length > 0 && (
							<div className="mt-2 flex items-center gap-1.5 flex-wrap">
								<span className="text-[11px] text-gray-500 dark:text-gray-400">People:</span>
								{directoryUsers.slice(0, 10).map(peer => {
									const address = formatIlmiAddress(peer.handle);
									return (
										<button
											key={peer.handle}
											type="button"
											onClick={() => setDraftTo(address)}
											title={
												peer.online
													? `${peer.displayName} (Online)`
													: `${peer.displayName} (Recent)`
											}
											className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-ios-blue/12 text-ios-blue hover:bg-ios-blue/20 active:scale-[0.98] transition-all"
										>
											<span
												aria-hidden="true"
												className={`w-1.5 h-1.5 rounded-full ${
													peer.online ? 'bg-ios-green' : 'bg-[#8e8e93]/60'
												}`}
											/>
											<span>@{peer.handle}</span>
										</button>
									);
								})}
							</div>
						)}
						{recipientError && (
							<p role="alert" className="text-xs text-ios-red mt-1">
								{recipientError}
							</p>
						)}
					</div>
				)}
			</div>

			{/* Thread */}
			<div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-3 pb-24 @xl:px-5 @xl:py-4">
				{mode === 'chat' &&
					active &&
					(() => {
						let lastSide: boolean | null = null;
						let lastDay = '';
						const total = active.messages.length;
						return active.messages.map((m, idx) => {
							const day = formatDayLabel(m.sentAt);
							const showDay = day !== '' && day !== lastDay;
							if (day !== '') lastDay = day;
							const groupBreak = lastSide === null || lastSide !== m.fromMe;
							lastSide = m.fromMe;

							const nextMsg = active.messages[idx + 1];
							const nextDay = nextMsg ? formatDayLabel(nextMsg.sentAt) : '';
							const isLastInGroup =
								!nextMsg || nextMsg.fromMe !== m.fromMe || (nextDay !== '' && nextDay !== day);
							const isLastMessage = idx === total - 1;

							const bubbleCorners = m.fromMe
								? isLastInGroup
									? 'rounded-[20px] rounded-br-md @xl:rounded-[16px] @xl:rounded-br-[5px]'
									: 'rounded-[20px] @xl:rounded-[16px]'
								: isLastInGroup
									? 'rounded-[20px] rounded-bl-md @xl:rounded-[16px] @xl:rounded-bl-[5px]'
									: 'rounded-[20px] @xl:rounded-[16px]';

							const isCloudMsg = m.id.startsWith('cloud:');
							const reactions = isCloudMsg ? (reactionsByMessage[m.id] ?? []) : [];
							const myReaction =
								reactions.find(r => r.fromHandle.toLowerCase() === myHandle.toLowerCase())
									?.reaction ?? null;
							const showPicker =
								isCloudMsg && activeReactionMsgId === m.id && Boolean(onToggleReaction);

							return (
								<div key={m.id}>
									{showDay && (
										<p className="text-center text-[11px] font-medium text-gray-500 dark:text-gray-400 my-3">
											{day}
										</p>
									)}
									<div
										className={`flex flex-col ${m.fromMe ? 'items-end' : 'items-start'} ${groupBreak ? 'mt-3' : 'mt-1'}`}
									>
										{showPicker && onToggleReaction && (
											<div className="mb-1">
												<TapbackPicker
													myReaction={myReaction}
													align={m.fromMe ? 'right' : 'left'}
													onSelect={kind => {
														setActiveReactionMsgId(null);
														onToggleReaction(m.id, kind);
													}}
												/>
											</div>
										)}
										{isCloudMsg && onToggleReaction ? (
											<button
												type="button"
												onClick={() =>
													setActiveReactionMsgId(prev => (prev === m.id ? null : m.id))
												}
												title="Click to react"
												className={`text-left max-w-[72%] px-3.5 py-2 text-[17px] leading-[22px] @xl:px-3 @xl:py-1.5 @xl:text-[13.5px] @xl:leading-[19px] whitespace-pre-wrap break-words ${bubbleCorners} ${
													m.fromMe
														? 'bg-ios-blue text-white'
														: 'bg-[#e9e9eb] dark:bg-[#2c2c2e] text-black dark:text-white'
												}`}
											>
												{m.text}
											</button>
										) : (
											<div
												className={`max-w-[72%] px-3.5 py-2 text-[17px] leading-[22px] @xl:px-3 @xl:py-1.5 @xl:text-[13.5px] @xl:leading-[19px] whitespace-pre-wrap break-words ${bubbleCorners} ${
													m.fromMe
														? 'bg-ios-blue text-white'
														: 'bg-[#e9e9eb] dark:bg-[#2c2c2e] text-black dark:text-white'
												}`}
											>
												{m.text}
											</div>
										)}
										{isCloudMsg && onToggleReaction && reactions.length > 0 && (
											<TapbackBadges
												reactions={reactions}
												myHandle={myHandle}
												align={m.fromMe ? 'right' : 'left'}
												onToggle={kind => onToggleReaction(m.id, kind)}
											/>
										)}
									</div>
									{isLastMessage && m.fromMe && (
										<p className="text-right text-[11px] font-medium text-gray-500 dark:text-gray-400 mt-1 pr-1">
											Delivered
										</p>
									)}
								</div>
							);
						});
					})()}
				{mode === 'chat' && <TypingBubble handles={typingHandles} />}
				{mode === 'new' && (
					<p className="text-center text-[11px] font-medium text-gray-500 dark:text-gray-400 my-3">
						Type a message below to start the conversation
					</p>
				)}
			</div>

			{/* Floating Liquid Glass Composer on mobile, static macOS composer on @xl: */}
			<div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none @xl:static @xl:inset-auto @xl:z-auto @xl:pointer-events-auto flex flex-col">
				{/* Cloud delivery error banner in active chat */}
				{mode === 'chat' && recipientError && (
					<div
						role="alert"
						className="pointer-events-auto shrink-0 mx-4 mb-1.5 px-3 py-1.5 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 backdrop-blur-md"
					>
						{recipientError}
					</div>
				)}

				{/* Subtle hint for non-sending controls */}
				{inputHint && (
					<div className="pointer-events-auto shrink-0 mx-3 mb-1.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#1c1c1e]/90 backdrop-blur-md border border-black/8 dark:border-white/12 @xl:mx-0 @xl:mb-0 @xl:px-4 @xl:py-0 @xl:pb-1 @xl:rounded-none @xl:bg-transparent @xl:border-0 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
						<span>{inputHint}</span>
						<button
							type="button"
							onClick={() => setInputHint(null)}
							className="text-ios-blue ml-2 font-medium"
						>
							Dismiss
						</button>
					</div>
				)}

				{/* Input bar */}
				<div className="ios-floating-dock-inset pb-safe @xl:pb-3 shrink-0 px-3 pt-1.5 @xl:px-4 @xl:py-3 flex items-center gap-2">
					<button
						type="button"
						onClick={() =>
							setInputHint(prev =>
								prev === 'Attachments are not available in offline preview.'
									? null
									: 'Attachments are not available in offline preview.'
							)
						}
						aria-label="Add attachment"
						className="pointer-events-auto ios-glass-circle @xl:bg-none @xl:shadow-none @xl:backdrop-blur-none @xl:border-0 w-10 h-10 @xl:w-7 @xl:h-7 rounded-full @xl:bg-black/5 dark:@xl:bg-white/10 text-gray-700 dark:text-gray-200 @xl:text-gray-500 dark:@xl:text-gray-300 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
					>
						<Plus aria-hidden="true" className="w-[18px] h-[18px] @xl:w-4 @xl:h-4" />
					</button>
					<div className="pointer-events-auto ios-glass-pill @xl:bg-none @xl:shadow-none @xl:backdrop-blur-none flex-1 flex items-center rounded-full pl-4 pr-1.5 py-1 @xl:pl-3.5 @xl:pr-1 @xl:py-0.5 @xl:border @xl:border-black/15 dark:@xl:border-white/20 @xl:bg-transparent min-w-0">
						<input
							type="text"
							value={draft}
							onChange={e => setDraft(e.target.value)}
							onKeyDown={e => {
								if (e.key === 'Enter') onSend();
							}}
							placeholder="iMessage"
							aria-label="Message text"
							className="flex-1 bg-transparent py-1.5 @xl:py-1 text-[17px] @xl:text-[13.5px] outline-none placeholder-gray-500 dark:placeholder-gray-400 min-w-0"
						/>
						<span className="w-8 h-8 @xl:w-7 @xl:h-7 shrink-0 flex items-center justify-center ml-1">
							{draft.trim() ? (
								<button
									type="button"
									onClick={onSend}
									disabled={sending}
									aria-label="Send message"
									className="w-8 h-8 @xl:w-6 @xl:h-6 rounded-full bg-ios-blue text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
								>
									<ArrowUp
										aria-hidden="true"
										className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5"
										strokeWidth={2.5}
									/>
								</button>
							) : (
								<button
									type="button"
									onClick={() =>
										setInputHint(prev =>
											prev === 'Voice messages are not available in offline preview.'
												? null
												: 'Voice messages are not available in offline preview.'
										)
									}
									aria-label="Voice message"
									className="w-8 h-8 @xl:w-6 @xl:h-6 rounded-full text-gray-500 dark:text-gray-400 flex items-center justify-center active:scale-95 transition-transform"
								>
									<Mic aria-hidden="true" className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5" />
								</button>
							)}
						</span>
					</div>
				</div>
			</div>
		</>
	);
}
