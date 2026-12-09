'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronRight, Globe, Search, SquarePen, Trash2, X } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import {
	avatarGradient,
	formatMessageTime,
	initials,
	lastMessage,
	type Conversation,
} from './conversations';

interface ConversationListViewProps {
	visible: Conversation[];
	selectedId: string | null;
	isLoungeSelected?: boolean;
	loungeUnread?: number;
	onlineCount?: number;
	query: string;
	setQuery: (query: string) => void;
	onOpenConvo: (id: string) => void;
	onOpenLounge?: () => void;
	onNewMessage: () => void;
	onDeleteConversations: (ids: ReadonlySet<string>) => void;
}

export function ConversationListView({
	visible,
	selectedId,
	isLoungeSelected = false,
	loungeUnread = 0,
	onlineCount = 0,
	query,
	setQuery,
	onOpenConvo,
	onOpenLounge,
	onNewMessage,
	onDeleteConversations,
}: ConversationListViewProps) {
	const [isEditing, setIsEditing] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

	useEffect(() => {
		if (!isEditing) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				setIsEditing(false);
				setSelectedIds(new Set());
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [isEditing]);

	const visibleIds = new Set(visible.map(c => c.id));
	const activeSelected = new Set(Array.from(selectedIds).filter(id => visibleIds.has(id)));
	const allVisibleSelected = visible.length > 0 && activeSelected.size === visible.length;

	const toggleEdit = () => {
		triggerHaptic('light');
		setIsEditing(prev => !prev);
		setSelectedIds(new Set());
	};

	const toggleSelect = (id: string) => {
		triggerHaptic('light');
		setSelectedIds(prev => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const handleToggleSelectAll = () => {
		triggerHaptic('light');
		if (allVisibleSelected) {
			setSelectedIds(new Set());
		} else {
			setSelectedIds(new Set(visible.map(c => c.id)));
		}
	};

	const handleDeleteSelected = () => {
		if (activeSelected.size === 0) return;
		onDeleteConversations(activeSelected);
		setSelectedIds(new Set());
		setIsEditing(false);
	};

	return (
		<>
			{/* Top Navigation Bar + Search (iOS large title on < @xl, compact macOS sidebar header on @xl:) */}
			<div className="pt-2 px-4 pb-2 shrink-0 @xl:px-3 @xl:pt-2.5 @xl:pb-2.5 @xl:border-b @xl:border-black/8 dark:@xl:border-white/8">
				<div className="grid grid-cols-[1fr_auto] items-center gap-y-1 @xl:gap-y-0">
					<button
						type="button"
						onClick={toggleEdit}
						disabled={!isEditing && visible.length === 0}
						className={`@xl:hidden col-start-1 row-start-1 justify-self-start py-1 -ml-1 px-1 text-ios-blue text-[17px] active:opacity-50 transition-opacity disabled:opacity-35 ${
							isEditing ? 'font-semibold' : 'font-normal'
						}`}
					>
						{isEditing ? 'Done' : 'Edit'}
					</button>
					<h1 className="col-span-2 row-start-2 text-ios-large-title mb-1.5 @xl:col-span-1 @xl:row-start-1 @xl:text-[13px] @xl:font-semibold @xl:leading-none @xl:tracking-tight @xl:mb-0 @xl:text-black/80 dark:@xl:text-white/85">
						Messages
					</h1>
					<button
						type="button"
						onClick={onNewMessage}
						aria-label="New message"
						disabled={isEditing}
						className={`col-start-2 row-start-1 justify-self-end p-1.5 -mr-1.5 text-ios-blue active:opacity-50 transition-opacity @xl:mr-0 @xl:p-1.5 @xl:rounded-md @xl:text-[#6e6e73] dark:@xl:text-[#a1a1a6] @xl:hover:bg-black/6 dark:@xl:hover:bg-white/10 @xl:hover:text-black dark:@xl:hover:text-white ${
							isEditing
								? 'opacity-0 pointer-events-none @xl:opacity-100 @xl:pointer-events-auto'
								: ''
						}`}
					>
						<SquarePen aria-hidden="true" className="w-5 h-5 @xl:w-4 @xl:h-4" />
					</button>
				</div>
				<div className="mt-1 @xl:mt-2 flex items-center rounded-[10px] @xl:rounded-[7px] px-2.5 h-9 @xl:h-[30px] bg-[#767680]/12 dark:bg-[#767680]/24 @xl:bg-black/[0.06] dark:@xl:bg-white/[0.08]">
					<Search
						aria-hidden="true"
						className="w-[15px] h-[15px] @xl:w-3.5 @xl:h-3.5 text-[#8e8e93] mr-2 @xl:mr-1.5 shrink-0"
					/>
					<input
						type="search"
						autoComplete="off"
						value={query}
						onChange={e => setQuery(e.target.value)}
						placeholder="Search"
						aria-label="Search conversations"
						className="flex-1 bg-transparent border-none outline-none text-[17px] @xl:text-[13px] placeholder-[#8e8e93] min-w-0 [&::-webkit-search-cancel-button]:hidden"
					/>
					{query && (
						<button
							type="button"
							onClick={() => setQuery('')}
							aria-label="Clear search"
							className="text-[#8e8e93] ml-2 @xl:ml-1.5 hover:text-black dark:hover:text-white transition-colors"
						>
							<X aria-hidden="true" size={14} />
						</button>
					)}
				</div>
			</div>

			<div
				className={`flex-1 overflow-y-auto ${
					isEditing ? 'pb-24' : 'pb-[max(env(safe-area-inset-bottom),2rem)]'
				} @xl:px-2 @xl:py-1.5 @xl:pb-3`}
			>
				{!query && !isEditing && onOpenLounge && (
					<div className="relative @xl:mb-1">
						<button
							type="button"
							onClick={onOpenLounge}
							aria-label="iLmi Lounge"
							aria-current={isLoungeSelected ? 'true' : undefined}
							className={`w-full flex items-center gap-2.5 pl-2.5 pr-4 min-h-[72px] py-2 text-left transition-colors duration-150 @xl:rounded-[10px] @xl:min-h-[60px] @xl:px-2 @xl:py-2 ${
								isLoungeSelected
									? 'active:bg-black/5 dark:active:bg-white/10 text-black dark:text-white @xl:bg-ios-blue @xl:text-white'
									: 'active:bg-black/5 dark:active:bg-white/10 @xl:hover:bg-black/[0.04] dark:@xl:hover:bg-white/[0.06] text-black dark:text-white'
							}`}
						>
							<span
								aria-hidden="true"
								className="w-3 @xl:w-2.5 shrink-0 flex items-center justify-center"
							>
								{loungeUnread > 0 && (
									<span
										className={`w-2.5 h-2.5 @xl:w-2 @xl:h-2 rounded-full bg-ios-blue ${
											isLoungeSelected ? '@xl:hidden' : ''
										}`}
									/>
								)}
							</span>
							<span
								aria-hidden="true"
								className={`w-[46px] h-[46px] @xl:w-9 @xl:h-9 rounded-full flex items-center justify-center shrink-0 ${
									isLoungeSelected
										? 'bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-white @xl:bg-none @xl:bg-white/20'
										: 'bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-white'
								}`}
							>
								<Globe size={17} />
							</span>
							<span className="flex-1 min-w-0">
								<span className="flex items-center justify-between gap-2 mb-0.5">
									<span className="text-[16px] @xl:text-[13px] font-semibold truncate">
										iLmi Lounge
									</span>
									<span
										className={`text-[12px] @xl:text-[11px] shrink-0 ${
											isLoungeSelected ? 'text-[#8e8e93] @xl:text-white/80' : 'text-[#8e8e93]'
										}`}
									>
										{onlineCount + 1} online
									</span>
								</span>
								<span
									className={`block text-[14px] @xl:text-[12px] truncate ${
										isLoungeSelected ? 'text-[#8e8e93] @xl:text-white/85' : 'text-[#8e8e93]'
									}`}
								>
									Public room
								</span>
							</span>
						</button>
						<div
							aria-hidden="true"
							className="h-[0.5px] bg-black/[0.08] dark:bg-white/[0.1] ml-[72px] @xl:mx-2 @xl:mt-1"
						/>
					</div>
				)}
				{visible.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 px-8 @xl:px-4 text-center">
						<p className="text-lg @xl:text-sm font-semibold mb-1">
							{query ? 'No Results' : 'No Messages'}
						</p>
						<p className="text-sm @xl:text-xs">
							{query ? `Nothing matches “${query.trim()}”.` : 'Start one with the compose button.'}
						</p>
					</div>
				) : (
					<ul className="m-0 list-none p-0 @xl:space-y-0.5">
						{visible.map((c, i) => {
							const last = lastMessage(c);
							const isSelected = selectedId === c.id;
							const isChecked = activeSelected.has(c.id);
							return (
								<li key={c.id} className="group/row relative">
									<button
										type="button"
										onClick={() => (isEditing ? toggleSelect(c.id) : onOpenConvo(c.id))}
										aria-label={
											isEditing
												? `${isChecked ? 'Deselect' : 'Select'} ${c.name}`
												: `${c.name}${c.read ? '' : ', unread'}`
										}
										aria-current={!isEditing && isSelected ? 'true' : undefined}
										aria-pressed={isEditing ? isChecked : undefined}
										className={`w-full flex items-center gap-2.5 pl-2.5 pr-4 min-h-[76px] py-2 text-left transition-colors @xl:rounded-[10px] @xl:min-h-[60px] @xl:px-2 @xl:py-2 ${
											isEditing && isChecked
												? 'bg-ios-blue/[0.08] dark:bg-ios-blue/[0.14] @xl:bg-transparent'
												: isSelected
													? 'active:bg-black/5 dark:active:bg-white/10 @xl:bg-[#0a84ff] @xl:text-white @xl:active:bg-[#0a84ff]'
													: 'active:bg-black/5 dark:active:bg-white/10 @xl:hover:bg-black/[0.04] dark:@xl:hover:bg-white/[0.06]'
										}`}
									>
										{isEditing && (
											<span
												aria-hidden="true"
												className={`@xl:hidden ml-1.5 mr-0.5 w-[22px] h-[22px] rounded-full border-[1.5px] shrink-0 flex items-center justify-center transition-colors ${
													isChecked
														? 'bg-ios-blue border-ios-blue text-white'
														: 'border-[#c7c7cc] dark:border-[#48484a]'
												}`}
											>
												{isChecked && <Check size={13} strokeWidth={3} />}
											</span>
										)}
										<span
											aria-hidden="true"
											className={`w-3 @xl:w-2.5 shrink-0 items-center justify-center ${
												isEditing ? 'hidden @xl:flex' : 'flex'
											}`}
										>
											{!c.read && (
												<span
													className={`w-2.5 h-2.5 @xl:w-2 @xl:h-2 rounded-full ${
														isSelected ? 'bg-ios-blue @xl:bg-white' : 'bg-ios-blue'
													}`}
												/>
											)}
										</span>
										<span
											aria-hidden="true"
											className={`w-[46px] h-[46px] @xl:w-9 @xl:h-9 rounded-full bg-gradient-to-br ${avatarGradient(c.name)} text-white text-[17px] @xl:text-[13px] font-semibold flex items-center justify-center shrink-0`}
										>
											{initials(c.name)}
										</span>
										<span className="flex-1 min-w-0">
											<span className="flex items-center justify-between gap-2 mb-0.5">
												<span
													className={`text-[16px] @xl:text-[13px] truncate ${
														c.read ? 'font-semibold' : 'font-bold'
													}`}
												>
													{c.name.endsWith('@ilmi.os')
														? `@${c.name.slice(0, -'@ilmi.os'.length)}`
														: c.name}
												</span>
												<span
													className={`inline-flex items-center gap-1 text-[13px] @xl:text-[11px] shrink-0 transition-opacity @xl:group-hover/row:opacity-0 @xl:group-focus-within/row:opacity-0 ${
														isSelected ? 'text-[#8e8e93] @xl:text-white/80' : 'text-[#8e8e93]'
													}`}
												>
													<span>{last ? formatMessageTime(last.sentAt) : ''}</span>
													{!isEditing && (
														<ChevronRight
															aria-hidden="true"
															size={14}
															strokeWidth={2.2}
															className="text-[#c7c7cc] dark:text-[#545458] @xl:hidden"
														/>
													)}
												</span>
											</span>
											<span
												aria-hidden="true"
												data-preview={last?.text ?? ''}
												className={`block text-[14px] @xl:text-[12px] leading-snug line-clamp-2 after:content-[attr(data-preview)] ${
													isSelected
														? 'text-[#8e8e93] dark:text-[#98989d] @xl:text-white/85 dark:@xl:text-white/85'
														: 'text-[#8e8e93] dark:text-[#98989d]'
												}`}
											/>
										</span>
									</button>
									<button
										type="button"
										onClick={() => onDeleteConversations(new Set([c.id]))}
										aria-label="Delete conversation"
										title={`Delete conversation with ${c.name}`}
										className={`hidden @xl:flex items-center justify-center absolute right-1.5 top-1.5 w-6 h-6 rounded-md opacity-0 pointer-events-none group-hover/row:opacity-100 group-hover/row:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-opacity ${
											isSelected
												? 'text-white/85 hover:text-white hover:bg-white/20'
												: 'text-[#8e8e93] hover:text-ios-red hover:bg-black/8 dark:hover:bg-white/10'
										}`}
									>
										<Trash2 aria-hidden="true" size={13} />
									</button>
									{i < visible.length - 1 && (
										<span
											aria-hidden="true"
											className={`block h-px bg-black/8 dark:bg-white/10 @xl:hidden ${
												isEditing ? 'ml-[104px]' : 'ml-[78px]'
											}`}
										/>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</div>

			{isEditing && (
				<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none">
					<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-5 flex items-center justify-between">
						<button
							type="button"
							onClick={handleToggleSelectAll}
							disabled={visible.length === 0}
							className="text-ios-blue text-[17px] font-normal active:opacity-50 transition-opacity disabled:opacity-35"
						>
							{allVisibleSelected ? 'Deselect All' : 'Select All'}
						</button>
						<button
							type="button"
							onClick={handleDeleteSelected}
							disabled={activeSelected.size === 0}
							className="text-ios-red text-[17px] font-normal active:opacity-50 transition-opacity disabled:opacity-35"
						>
							{activeSelected.size > 0 ? `Delete (${activeSelected.size})` : 'Delete'}
						</button>
					</div>
				</div>
			)}
		</>
	);
}
