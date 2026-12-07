'use client';

import type React from 'react';
import { ChevronRight, SquarePen } from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import { QuickHandleBar } from '../Messages/QuickHandleBar';
import { Email, Mailbox, ACCOUNT_FOLDERS, MailboxItem } from './index';
import { DEFAULT_MAILBOXES_WIDTH } from './mailLayout';

interface MailboxesPaneProps {
	darkMode: boolean;
	isActiveView: boolean;
	animationClass: string;
	isEditing: boolean;
	width?: number;
	onToggleEditMode: () => void;
	mailboxesWithCounts: Mailbox[];
	hiddenMailboxes: string[];
	selectedMailbox: string;
	expandedAccounts: Set<string>;
	emails: Email[];
	onToggleHiddenMailbox: (key: string) => void;
	onNavigateToMailbox: (mailboxId: string) => void;
	onToggleAccount: (id: string) => void;
	onOpenCompose: () => void;
}

export default function MailboxesPane({
	darkMode,
	isActiveView,
	animationClass,
	isEditing,
	width = DEFAULT_MAILBOXES_WIDTH,
	onToggleEditMode,
	mailboxesWithCounts,
	hiddenMailboxes,
	selectedMailbox,
	expandedAccounts,
	emails,
	onToggleHiddenMailbox,
	onNavigateToMailbox,
	onToggleAccount,
	onOpenCompose,
}: MailboxesPaneProps) {
	return (
		<div
			data-mail-pane="mailboxes"
			style={{ '--mailboxes-width': `${width}px` } as React.CSSProperties}
			className={`
					flex flex-col min-w-0
					w-full @2xl:w-[var(--mailboxes-width)] @2xl:shrink-0 ${
						darkMode ? 'bg-black @2xl:bg-[#161618]' : 'bg-[#f2f2f7] @2xl:bg-[#f5f5f7]'
					}
					${isActiveView ? `flex ${animationClass}` : 'hidden @2xl:flex'}
				`}
		>
			{/* iOS Mailboxes Navigation Bar (mobile only — macOS Mail has no Edit button) */}
			<div
				className={`@2xl:hidden pt-3 px-4 pb-2 flex items-center justify-end shrink-0 ${darkMode ? 'bg-black' : 'bg-[#f2f2f7]'}`}
			>
				<button
					type="button"
					onClick={onToggleEditMode}
					className="relative text-ios-blue text-base font-normal active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
				>
					{isEditing ? 'Done' : 'Edit'}
				</button>
			</div>

			{/* iOS Large Title (mobile only) */}
			<div className={`@2xl:hidden px-4 pb-3 ${darkMode ? 'bg-black' : 'bg-[#f2f2f7]'}`}>
				<h1 className="text-ios-large-title">Mailboxes</h1>
			</div>

			{/* macOS Compact Sidebar Header (desktop only) */}
			<div className="hidden @2xl:flex items-center justify-between px-3.5 pt-3 pb-1 shrink-0">
				<span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
					Favorites
				</span>
			</div>

			{/* Quick @ilmi.os Handle Bar */}
			<div className="px-2 pb-1 @2xl:px-1.5 shrink-0">
				<QuickHandleBar compact />
			</div>

			{/* Mailboxes Grouped Content */}
			<div className="flex-1 overflow-y-auto pb-4 space-y-4 @2xl:space-y-3">
				{/* Smart Mailboxes Card (iOS grouped card on mobile; flat macOS sidebar list on desktop) */}
				<div
					className={`mx-4 rounded-xl overflow-hidden shadow-xs border @2xl:mx-2 @2xl:rounded-none @2xl:shadow-none @2xl:border-0 @2xl:bg-transparent @2xl:space-y-0.5 ${
						darkMode ? 'bg-[#1c1c1e] border-white/10' : 'bg-white border-black/5'
					}`}
				>
					{mailboxesWithCounts
						.filter(m => m.type !== 'account')
						.filter(m => isEditing || !hiddenMailboxes.includes(m.id))
						.map(mailbox => (
							<MailboxItem
								key={mailbox.id}
								item={mailbox}
								isActive={selectedMailbox === mailbox.id}
								dimmed={hiddenMailboxes.includes(mailbox.id)}
								onClick={() =>
									isEditing ? onToggleHiddenMailbox(mailbox.id) : onNavigateToMailbox(mailbox.id)
								}
								darkMode={darkMode}
							/>
						))}
				</div>

				{/* Accounts Section */}
				{mailboxesWithCounts
					.filter(m => m.type === 'account')
					.map(account => (
						<div key={account.id} className="space-y-1.5 @2xl:space-y-1">
							<div
								className="flex items-center justify-between px-6 @2xl:px-3.5 cursor-pointer select-none"
								onClick={() => onToggleAccount(account.id)}
								onKeyDown={e => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										onToggleAccount(account.id);
									}
								}}
								role="button"
								tabIndex={0}
								aria-expanded={expandedAccounts.has(account.id)}
								aria-label={`${account.name} folders`}
							>
								<span className="text-xs @2xl:text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
									{account.name}
								</span>
								<ChevronRight
									aria-hidden="true"
									size={11}
									className={`text-gray-500 dark:text-gray-400 shrink-0 transition-transform duration-200 ${
										expandedAccounts.has(account.id) ? 'rotate-90' : ''
									}`}
								/>
							</div>

							{expandedAccounts.has(account.id) && (
								<div
									className={`mx-4 rounded-xl overflow-hidden shadow-xs border @2xl:mx-2 @2xl:rounded-none @2xl:shadow-none @2xl:border-0 @2xl:bg-transparent @2xl:space-y-0.5 ${
										darkMode ? 'bg-[#1c1c1e] border-white/10' : 'bg-white border-black/5'
									}`}
								>
									{ACCOUNT_FOLDERS.filter(folder =>
										isEditing ? true : !hiddenMailboxes.includes(`${account.id}-${folder.id}`)
									).map(folder => (
										<MailboxItem
											key={`${account.id}-${folder.id}`}
											item={{
												...folder,
												count:
													folder.id === 'inbox'
														? emails.filter(e => e.mailbox === 'inbox' && !e.read).length
														: emails.filter(e => e.mailbox === folder.id).length,
											}}
											ariaLabel={`${account.name} ${folder.name}`}
											isActive={selectedMailbox === folder.id}
											dimmed={hiddenMailboxes.includes(`${account.id}-${folder.id}`)}
											onClick={() =>
												isEditing
													? onToggleHiddenMailbox(`${account.id}-${folder.id}`)
													: onNavigateToMailbox(folder.id)
											}
											darkMode={darkMode}
										/>
									))}
								</div>
							)}
						</div>
					))}
			</div>

			{/* iOS 26/27 Liquid Glass Floating Bottom Toolbar */}
			<div className="@2xl:hidden ios-floating-dock-inset shrink-0 px-4 pt-1.5 select-none">
				<div className="ios-glass-pill h-[52px] rounded-full px-5 flex items-center justify-between text-black dark:text-white">
					<div className="w-8" />
					<div className="text-[12px] text-gray-500 dark:text-gray-400 font-medium">
						Updated Just Now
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
				</div>
			</div>
		</div>
	);
}
