'use client';

import { memo } from 'react';
import {
	Archive,
	CircleX,
	Cloud,
	File,
	FileText,
	Flag,
	Inbox,
	Layers,
	Mail as MailIcon,
	Send,
	Star,
	Trash2,
	ChevronRight,
	type LucideIcon,
} from 'lucide-react';
import { Mailbox } from './types';

// FontAwesome class names from mailbox data mapped to Lucide.
// Inbox-style keys from mailbox data mapped to Lucide.
// Brand providers (google, yahoo) have no Lucide equivalent: generic Mail.
const MAILBOX_ICONS: Record<string, LucideIcon> = {
	'layer-group': Layers,
	cloud: Cloud,
	google: MailIcon,
	yahoo: MailIcon,
	star: Star,
	flag: Flag,
	'file-alt': FileText,
	'paper-plane': Send,
	'times-circle': CircleX,
	'trash-alt': Trash2,
	archive: Archive,
	inbox: Inbox,
	file: File,
};

interface MailboxItemProps {
	item: Mailbox;
	isActive: boolean;
	onClick: () => void;
	darkMode: boolean;
	dimmed?: boolean;
	ariaLabel?: string;
}

function MailboxItem({ item, isActive, onClick, darkMode, dimmed, ariaLabel }: MailboxItemProps) {
	const ItemIcon = MAILBOX_ICONS[item.icon] ?? File;
	const iconTint =
		item.id === 'flagged'
			? 'text-ios-orange'
			: item.id === 'vip'
				? 'text-ios-yellow'
				: 'text-ios-blue';
	return (
		<div
			onClick={onClick}
			onKeyDown={e => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					onClick();
				}
			}}
			role="button"
			tabIndex={0}
			aria-label={ariaLabel ?? item.name}
			className={`flex items-center justify-between gap-2 px-4 py-3 @2xl:px-2.5 @2xl:py-1.5 @2xl:rounded-lg cursor-pointer select-none transition-colors border-b @2xl:border-b-0 last:border-b-0 ${dimmed ? 'opacity-40' : ''} ${
				darkMode
					? 'border-white/10 hover:bg-white/6 active:bg-white/10'
					: 'border-gray-100 hover:bg-black/[0.04] active:bg-black/[0.08]'
			} ${isActive ? (darkMode ? 'bg-white/10 @2xl:bg-ios-blue/25' : 'bg-ios-blue/10 @2xl:bg-ios-blue/14') : ''}`}
		>
			<div className="flex items-center gap-3.5 @2xl:gap-2.5 min-w-0 flex-1">
				<div className={`w-6 @2xl:w-4 shrink-0 flex items-center justify-center ${iconTint}`}>
					<ItemIcon aria-hidden="true" size={15} />
				</div>
				<span
					className={`text-base @2xl:text-[13px] truncate whitespace-nowrap ${
						isActive ? 'font-medium' : 'font-normal'
					} ${darkMode ? 'text-white' : 'text-[#1d1d1f]'}`}
				>
					{item.name}
				</span>
			</div>
			<div className="flex items-center gap-2 shrink-0">
				{item.count !== undefined && item.count > 0 && (
					<span className="text-gray-500 dark:text-gray-400 text-sm @2xl:text-[12px] font-medium tabular-nums">
						{item.count}
					</span>
				)}
				<ChevronRight
					aria-hidden="true"
					size={12}
					className="@2xl:hidden text-gray-300 dark:text-gray-600"
				/>
			</div>
		</div>
	);
}

export default memo(MailboxItem);
