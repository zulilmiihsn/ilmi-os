'use client';

import { memo } from 'react';
import {
	ChevronDown,
	ChevronLeft,
	ChevronUp,
	Flag,
	FolderOpen,
	Reply,
	SquarePen,
	Star,
	Trash2,
} from 'lucide-react';
import { Email } from './types';
import { parseMailDate } from './mailSelectors';
import { triggerHaptic } from '@/utils/haptic';

interface EmailDetailProps {
	email: Email;
	mailboxName?: string;
	onBack: () => void;
	onReply: () => void;
	onNewEmail: () => void;
	onDelete: (id: string) => void;
	onArchive: (id: string) => void;
	onToggleFlag: (id: string) => void;
	onPrev: () => void;
	onNext: () => void;
	hasPrev: boolean;
	hasNext: boolean;
	darkMode: boolean;
}

function EmailDetail({
	email,
	mailboxName = 'All Inboxes',
	onBack,
	onReply,
	onNewEmail,
	onDelete,
	onArchive,
	onToggleFlag,
	onPrev,
	onNext,
	hasPrev,
	hasNext,
	darkMode,
}: EmailDetailProps) {
	const parsedTimestamp = parseMailDate(email.date);
	const formattedFullDate =
		parsedTimestamp > 0
			? new Date(parsedTimestamp).toLocaleString('en-US', {
					weekday: 'long',
					year: 'numeric',
					month: 'long',
					day: 'numeric',
					hour: 'numeric',
					minute: '2-digit',
				})
			: email.date;

	return (
		<div
			className={`relative flex flex-col h-full select-none ${darkMode ? 'bg-black text-white' : 'bg-white text-black'}`}
		>
			{/* Native iOS Detail Header / macOS Desktop Reading Pane Toolbar */}
			<div
				className={`relative z-10 flex items-center justify-between gap-3 px-4 pt-3 pb-2 @2xl:py-2 border-b shrink-0 backdrop-blur-xl ${
					darkMode
						? 'bg-black/80 @2xl:bg-[#1c1c1e]/95 border-white/10'
						: 'bg-white/80 @2xl:bg-[#f5f5f7]/95 border-black/[0.08] @2xl:border-black/10'
				}`}
			>
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onBack();
					}}
					className="@2xl:hidden ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[15px] leading-none font-semibold text-ios-blue min-w-0 max-w-[65%] active:scale-95 transition-transform"
				>
					<ChevronLeft
						aria-hidden="true"
						size={18}
						strokeWidth={2.4}
						className="-ml-0.5 shrink-0"
					/>
					<span className="truncate">{mailboxName}</span>
				</button>

				{/* macOS Desktop Top Action Toolbar */}
				<div className="hidden @2xl:flex items-center gap-1">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('medium');
							onDelete(email.id);
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							darkMode ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="Delete Email"
						title="Delete"
					>
						<Trash2 aria-hidden="true" size={15} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onArchive(email.id);
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							darkMode ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="Archive Email"
						title="Archive"
					>
						<FolderOpen aria-hidden="true" size={15} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onReply();
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							darkMode ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="Reply Email"
						title="Reply"
					>
						<Reply aria-hidden="true" size={15} />
					</button>
					<button
						type="button"
						onClick={() => onToggleFlag(email.id)}
						aria-pressed={Boolean(email.isFlagged)}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							email.isFlagged
								? 'text-ios-orange hover:bg-ios-orange/10'
								: darkMode
									? 'text-gray-300 hover:bg-white/10'
									: 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label={email.isFlagged ? 'Unflag Email' : 'Flag Email'}
						title={email.isFlagged ? 'Unflag' : 'Flag'}
					>
						<Flag aria-hidden="true" size={15} fill={email.isFlagged ? 'currentColor' : 'none'} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onNewEmail();
						}}
						className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
							darkMode ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-black/5'
						}`}
						aria-label="New Email"
						title="New Message"
					>
						<SquarePen aria-hidden="true" size={15} />
					</button>
				</div>

				<div className="flex items-center gap-5 @2xl:gap-1 shrink-0 text-ios-blue @2xl:text-gray-600 dark:@2xl:text-gray-300 text-base">
					<button
						type="button"
						onClick={onPrev}
						disabled={!hasPrev}
						aria-label="Previous email"
						className="relative p-1 @2xl:w-7 @2xl:h-7 @2xl:p-0 @2xl:rounded-md @2xl:flex @2xl:items-center @2xl:justify-center @2xl:hover:bg-black/5 dark:@2xl:hover:bg-white/10 active:opacity-60 disabled:opacity-30 transition-opacity after:absolute after:-inset-2.5 after:content-[''] @2xl:after:hidden"
					>
						<ChevronUp aria-hidden="true" size={16} />
					</button>
					<button
						type="button"
						onClick={onNext}
						disabled={!hasNext}
						aria-label="Next email"
						className="relative p-1 @2xl:w-7 @2xl:h-7 @2xl:p-0 @2xl:rounded-md @2xl:flex @2xl:items-center @2xl:justify-center @2xl:hover:bg-black/5 dark:@2xl:hover:bg-white/10 active:opacity-60 disabled:opacity-30 transition-opacity after:absolute after:-inset-2.5 after:content-[''] @2xl:after:hidden"
					>
						<ChevronDown aria-hidden="true" size={16} />
					</button>
				</div>
			</div>

			{/* Email Message Content Area */}
			<div className="flex-1 overflow-y-auto px-5 pt-4 pb-24 @2xl:py-4">
				{/* Sender Info Row */}
				<div className="flex justify-between items-start mb-4">
					<div className="flex items-center gap-3">
						{/* Avatar Initial */}
						<div
							className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-semibold shadow-inner ${
								darkMode ? 'bg-[#2c2c2e] text-white' : 'bg-gray-200 text-gray-700'
							}`}
						>
							{email.from.charAt(0).toUpperCase()}
						</div>
						<div>
							<div className="flex items-center gap-2">
								<span
									className={`font-semibold text-base ${darkMode ? 'text-white' : 'text-black'}`}
								>
									{email.from}
								</span>
								{email.isVip && <Star aria-hidden="true" size={12} className="text-ios-yellow" />}
							</div>
							<div className="text-xs text-gray-500 dark:text-gray-400 font-medium">
								To: {email.to || 'Me'}
							</div>
						</div>
					</div>

					<div className="text-xs text-gray-500 dark:text-gray-400 font-normal pt-1">
						{email.date}
					</div>
				</div>

				{/* Subject Title */}
				<h1 className={`text-ios-title1 mb-2 ${darkMode ? 'text-white' : 'text-black'}`}>
					{email.subject}
				</h1>

				{/* Formatted Date & Time */}
				<div className="text-xs text-gray-500 dark:text-gray-400 mb-6 pb-3 border-b border-gray-100 dark:border-white/10">
					{formattedFullDate}
				</div>

				{/* Email Body */}
				<div
					className={`text-[15px] leading-relaxed whitespace-pre-wrap ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}
				>
					{email.preview}
				</div>
			</div>

			{/* Liquid Glass Floating Action Pill (mobile; desktop uses top toolbar) */}
			<div className="@2xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-6 flex items-center justify-between text-black dark:text-white">
					{/* Trash */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('medium');
							onDelete(email.id);
						}}
						className="relative text-ios-blue p-1.5 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-['']"
						aria-label="Delete Email"
					>
						<Trash2 aria-hidden="true" className="w-[21px] h-[21px]" />
					</button>

					{/* Archive / Folder */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onArchive(email.id);
						}}
						className="relative text-ios-blue p-1.5 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-['']"
						aria-label="Archive Email"
					>
						<FolderOpen aria-hidden="true" className="w-[21px] h-[21px]" />
					</button>

					{/* Reply */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onReply();
						}}
						className="relative text-ios-blue p-1.5 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-['']"
						aria-label="Reply Email"
					>
						<Reply aria-hidden="true" className="w-[21px] h-[21px]" />
					</button>

					{/* Flag */}
					<button
						type="button"
						onClick={() => onToggleFlag(email.id)}
						aria-pressed={Boolean(email.isFlagged)}
						className={`relative p-1.5 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-[''] ${
							email.isFlagged ? 'text-ios-orange' : 'text-ios-blue'
						}`}
						aria-label={email.isFlagged ? 'Unflag Email' : 'Flag Email'}
					>
						<Flag
							aria-hidden="true"
							className="w-[21px] h-[21px]"
							fill={email.isFlagged ? 'currentColor' : 'none'}
						/>
					</button>

					{/* Compose */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onNewEmail();
						}}
						className="relative text-ios-blue p-1.5 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-['']"
						aria-label="New Email"
					>
						<SquarePen aria-hidden="true" className="w-[21px] h-[21px]" />
					</button>
				</div>
			</div>
		</div>
	);
}

export default memo(EmailDetail);
