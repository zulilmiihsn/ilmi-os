'use client';

import type React from 'react';
import { ChevronLeft, CircleX, Funnel, Inbox, Search, SquarePen } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import type { Email } from './types';
import SwipeableEmailItem from './SwipeableEmailItem';
import { DEFAULT_LIST_WIDTH } from './mailLayout';

interface EmailListPaneProps {
	darkMode: boolean;
	isActiveView: boolean;
	animationClass: string;
	mailboxTitle: string;
	isEditing: boolean;
	width?: number;
	searchQuery: string;
	displayEmails: Email[];
	selectedEmailId: string | null;
	selectedForAction: Set<string>;
	isUnreadFilterActive: boolean;
	onBack: () => void;
	onToggleEditMode: () => void;
	onSearchChange: (value: string) => void;
	onNavigateToEmail: (id: string) => void;
	onDeleteEmail: (id: string) => void;
	onArchiveEmail: (id: string) => void;
	onBatchArchive: () => void;
	onBatchDelete: () => void;
	onToggleUnreadFilter: () => void;
	onOpenCompose: () => void;
}

export default function EmailListPane({
	darkMode,
	isActiveView,
	animationClass,
	mailboxTitle,
	isEditing,
	width = DEFAULT_LIST_WIDTH,
	searchQuery,
	displayEmails,
	selectedEmailId,
	selectedForAction,
	isUnreadFilterActive,
	onBack,
	onToggleEditMode,
	onSearchChange,
	onNavigateToEmail,
	onDeleteEmail,
	onArchiveEmail,
	onBatchArchive,
	onBatchDelete,
	onToggleUnreadFilter,
	onOpenCompose,
}: EmailListPaneProps) {
	const unreadCount = displayEmails.filter(e => !e.read).length;

	return (
		<div
			data-mail-pane="list"
			style={{ '--list-width': `${width}px` } as React.CSSProperties}
			className={`
					relative flex flex-col min-w-0
					w-full @2xl:w-[var(--list-width)] @2xl:shrink-0 ${darkMode ? 'bg-black @2xl:bg-[#1c1c1e]' : 'bg-white'}
					${isActiveView ? `flex ${animationClass}` : 'hidden @2xl:flex'}
				`}
		>
			{/* iOS List Navigation Bar (mobile only) */}
			<div
				className={`@2xl:hidden pt-3 px-4 pb-2 flex items-center justify-between shrink-0 ${darkMode ? 'bg-black' : 'bg-white'}`}
			>
				<button
					type="button"
					onClick={onBack}
					className="ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[15px] leading-none font-semibold text-ios-blue active:scale-95 transition-transform"
				>
					<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} className="-ml-0.5" />
					<span>Mailboxes</span>
				</button>

				<button
					type="button"
					onClick={onToggleEditMode}
					className="relative text-ios-blue text-base font-normal active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
				>
					{isEditing ? 'Done' : 'Edit'}
				</button>
			</div>

			{/* iOS Large Title (mobile only) */}
			<div className={`@2xl:hidden px-4 pb-2 ${darkMode ? 'bg-black' : 'bg-white'}`}>
				<h1 className="text-ios-large-title capitalize">{mailboxTitle}</h1>
			</div>

			{/* macOS Compact Message List Header (desktop only — no Edit button, crisp macOS typography) */}
			<div className="hidden @2xl:flex items-center justify-between px-3.5 pt-3 pb-2 shrink-0">
				<div className="min-w-0">
					<h1 className="text-[16px] font-semibold tracking-[-0.015em] leading-tight capitalize truncate">
						{mailboxTitle}
					</h1>
					<p className="text-[11px] text-gray-500 dark:text-gray-400 leading-tight mt-0.5">
						{isUnreadFilterActive
							? 'Filtered by Unread'
							: unreadCount > 0
								? `${displayEmails.length} messages, ${unreadCount} unread`
								: `${displayEmails.length} messages`}
					</p>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onToggleUnreadFilter();
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							isUnreadFilterActive
								? 'bg-ios-blue text-white'
								: darkMode
									? 'text-gray-300 hover:bg-white/10'
									: 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="Filter Unread"
						title="Filter Unread"
					>
						<Funnel aria-hidden="true" size={14} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onOpenCompose();
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							darkMode ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="Compose Email"
						title="New Message"
					>
						<SquarePen aria-hidden="true" size={15} />
					</button>
				</div>
			</div>

			{/* Search Bar */}
			<div
				className={`px-4 @2xl:px-3.5 pb-3 @2xl:pb-2.5 ${darkMode ? 'bg-black @2xl:bg-transparent' : 'bg-white @2xl:bg-transparent'}`}
			>
				<div
					className={`flex items-center h-9 rounded-[10px] px-2.5 bg-[#767680]/12 dark:bg-[#767680]/24 @2xl:h-[30px] @2xl:rounded-lg @2xl:border ${
						darkMode
							? '@2xl:bg-white/8 @2xl:border-white/10'
							: '@2xl:bg-[#e3e3e8]/70 @2xl:border-black/5'
					}`}
				>
					<Search
						aria-hidden="true"
						className="w-[15px] h-[15px] @2xl:w-3.5 @2xl:h-3.5 text-gray-500 dark:text-gray-400 mr-2 shrink-0"
					/>
					<input
						type="search"
						autoComplete="off"
						placeholder="Search"
						aria-label="Search mail"
						value={searchQuery}
						onChange={e => onSearchChange(e.target.value)}
						className="flex-1 bg-transparent border-none outline-none text-[17px] @2xl:text-[13px] placeholder-gray-500 dark:placeholder-gray-400 min-w-0 [&::-webkit-search-cancel-button]:hidden"
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={() => onSearchChange('')}
							aria-label="Clear search"
							className="text-gray-500 dark:text-gray-400 ml-1.5 shrink-0"
						>
							<CircleX aria-hidden="true" size={14} />
						</button>
					)}
				</div>
			</div>

			{/* Email Item Rows */}
			<div className="flex-1 overflow-y-auto pb-24 @2xl:pb-4">
				{displayEmails.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 py-12">
						<Inbox aria-hidden="true" size={36} className="mb-2 opacity-40" />
						<p className="text-sm font-medium">
							{isUnreadFilterActive ? 'No Unread Mail' : 'No Mail'}
						</p>
					</div>
				) : (
					displayEmails.map(email => (
						<SwipeableEmailItem
							key={email.id}
							email={email}
							isSelected={selectedEmailId === email.id}
							isEditing={isEditing}
							isChecked={selectedForAction.has(email.id)}
							onClick={() => onNavigateToEmail(email.id)}
							onDelete={() => onDeleteEmail(email.id)}
							onArchive={() => onArchiveEmail(email.id)}
							darkMode={darkMode}
						/>
					))
				)}
			</div>

			{/* Liquid Glass Floating Bottom Toolbar */}
			<div className="@2xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-5 flex items-center justify-between text-black dark:text-white">
					{isEditing ? (
						<>
							<button
								type="button"
								onClick={onBatchArchive}
								disabled={selectedForAction.size === 0}
								className={`text-[17px] font-normal ${selectedForAction.size > 0 ? 'text-ios-blue' : 'text-gray-500 dark:text-gray-400 opacity-50'}`}
							>
								Archive
							</button>
							<div className="text-[12px] text-gray-500 dark:text-gray-400 font-medium">
								{selectedForAction.size > 0
									? `${selectedForAction.size} Selected`
									: 'Select Messages'}
							</div>
							<button
								type="button"
								onClick={onBatchDelete}
								disabled={selectedForAction.size === 0}
								className={`text-[17px] font-normal ${selectedForAction.size > 0 ? 'text-ios-red' : 'text-gray-500 dark:text-gray-400 opacity-50'}`}
							>
								Delete
							</button>
						</>
					) : (
						<>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									onToggleUnreadFilter();
								}}
								className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 after:absolute after:-inset-2 after:content-[''] ${
									isUnreadFilterActive ? 'bg-ios-blue text-white shadow-xs' : 'text-ios-blue'
								}`}
								aria-label="Filter Unread"
							>
								<Funnel aria-hidden="true" size={18} />
							</button>

							<div className="text-[12px] text-gray-500 dark:text-gray-400 font-medium">
								{isUnreadFilterActive
									? 'Filtered by: Unread'
									: displayEmails.filter(e => !e.read).length > 0
										? `${displayEmails.filter(e => !e.read).length} Unread`
										: 'Updated Just Now'}
							</div>

							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									onOpenCompose();
								}}
								className="relative w-8 h-8 flex items-center justify-end text-ios-blue active:scale-95 transition-transform after:absolute after:-inset-2 after:content-['']"
								aria-label="Compose Email"
							>
								<SquarePen aria-hidden="true" size={22} />
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
