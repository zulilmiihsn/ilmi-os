'use client';

import React from 'react';
import {
	Battery,
	Bell,
	Bluetooth,
	Check,
	ChevronRight,
	Cog,
	Folder,
	Images,
	Info,
	Moon,
	Radio,
	Server,
	StickyNote,
	Sun,
	SunMoon,
	Wifi,
	type LucideIcon,
} from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import { isImageWallpaper } from '../../../stores/settings';

export const SETTINGS_THEME = {
	light: {
		bg: 'bg-[#f2f2f7]',
		text: 'text-black',
		textSecondary: 'text-[#8e8e93]',
		sectionBg: 'bg-white border border-black/[0.04] @xl:border-black/[0.07]',
		separator: 'border-[#c6c6c8]/55 @xl:border-black/[0.06]',
	},
	dark: {
		bg: 'bg-black',
		text: 'text-white',
		textSecondary: 'text-[#8e8e93]',
		sectionBg: 'bg-[#1c1c1e] @xl:bg-white/[0.05] border border-white/[0.06] @xl:border-white/[0.08]',
		separator: 'border-[#38383a] @xl:border-white/[0.08]',
	},
};

const SETTINGS_ICONS: Record<string, LucideIcon> = {
	battery: Battery,
	moon: Moon,
	'sun-moon': SunMoon,
	sun: Sun,
	wifi: Wifi,
	bluetooth: Bluetooth,
	radio: Radio,
	bell: Bell,
	images: Images,
	folder: Folder,
	'sticky-note': StickyNote,
	'info-circle': Info,
	gear: Cog,
	cog: Cog,
	server: Server,
};

export const Section = ({
	children,
	title,
	footer,
	darkMode,
	className = '',
}: {
	children: React.ReactNode;
	title?: string;
	footer?: string;
	darkMode: boolean;
	className?: string;
}) => {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	return (
		<div className={`mb-5 mx-4 sm:mx-6 md:max-w-2xl md:mx-auto @xl:mx-0 @xl:max-w-none @xl:mb-5 ${className}`}>
			{title && (
				<h2
					className={`text-[12px] uppercase @xl:normal-case mb-1.5 pl-4 @xl:pl-1 @xl:text-[13px] @xl:font-semibold font-normal tracking-wide @xl:tracking-normal transition-colors ${theme.textSecondary} ${darkMode ? '@xl:text-white/85' : '@xl:text-black/80'}`}
				>
					{title}
				</h2>
			)}
			<div className={`${theme.sectionBg} rounded-[12px] @xl:rounded-[10px] overflow-hidden transition-colors`}>
				{children}
			</div>
			{footer && (
				<p className={`mt-1.5 px-4 @xl:px-1 text-[12px] leading-snug ${theme.textSecondary}`}>
					{footer}
				</p>
			)}
		</div>
	);
};

export const ListItem = ({
	icon,
	label,
	subtitle,
	value,
	hasArrow = true,
	iconColor = 'bg-gray-400',
	iconClass = 'cog',
	isLast = false,
	isLastDesktop = false,
	onClick,
	children,
	darkMode,
	showSeparator = true,
}: {
	icon?: React.ReactNode;
	label: string;
	subtitle?: string;
	value?: string;
	hasArrow?: boolean;
	iconColor?: string;
	iconClass?: string;
	isLast?: boolean;
	isLastDesktop?: boolean;
	onClick?: () => void;
	children?: React.ReactNode;
	darkMode: boolean;
	showSeparator?: boolean;
}) => {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const ItemIcon = !icon && iconClass ? (SETTINGS_ICONS[iconClass] ?? null) : null;

	return (
		<div
			className={`flex items-center group ${onClick ? 'cursor-pointer' : ''} ${darkMode ? 'active:bg-white/5' : 'active:bg-gray-100'} transition-colors select-none`}
			onClick={() => {
				if (onClick) {
					triggerHaptic('light');
					onClick();
				}
			}}
			onKeyDown={e => {
				if (onClick && (e.key === 'Enter' || e.key === ' ')) {
					e.preventDefault();
					triggerHaptic('light');
					onClick();
				}
			}}
			role={onClick ? 'button' : undefined}
			tabIndex={onClick ? 0 : undefined}
		>
			{/* Icon Column */}
			<div className="pl-3.5 pr-3 py-2.5 @xl:py-2.5">
				<div
					className={`w-[29px] h-[29px] @xl:w-6 @xl:h-6 rounded-[7px] @xl:rounded-[6px] flex items-center justify-center ${iconColor} text-white shadow-xs shrink-0 text-sm`}
				>
					{icon ? icon : ItemIcon ? <ItemIcon aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" /> : null}
				</div>
			</div>

			{/* Content Column */}
			<div
				className={`flex-1 flex items-center justify-between py-2.5 @xl:py-2.5 pr-3.5 border-b min-w-0 ${!isLast && showSeparator ? theme.separator : 'border-transparent'} ${isLastDesktop ? '@xl:border-transparent' : ''} transition-colors`}
			>
				<div className="min-w-0 pr-2">
					<span className={`block text-[16px] @xl:text-[13px] ${theme.text} font-normal truncate tracking-[-0.01em]`}>
						{label}
					</span>
					{subtitle && (
						<span className={`block text-[12px] @xl:text-[11px] ${theme.textSecondary} mt-0.5 leading-snug`}>
							{subtitle}
						</span>
					)}
				</div>

				<div className="flex items-center gap-1.5 shrink-0">
					{children}
					{value && (
						<span className={`${theme.textSecondary} text-[15px] @xl:text-[13px] max-w-[140px] truncate`}>
							{value}
						</span>
					)}
					{hasArrow && onClick && (
						<ChevronRight
							aria-hidden="true"
							size={16}
							strokeWidth={2.2}
							className="text-[#c7c7cc] dark:text-[#545458]"
						/>
					)}
				</div>
			</div>
		</div>
	);
};

export const Toggle = ({
	checked,
	onChange,
	darkMode,
	label,
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
	darkMode: boolean;
	label?: string;
}) => (
	<div
		className={`w-[51px] h-[31px] @xl:w-[38px] @xl:h-[22px] rounded-full p-[2px] flex items-center cursor-pointer transition-colors duration-300 ease-in-out ${
			checked
				? 'bg-ios-green @xl:bg-ios-blue'
				: darkMode
					? 'bg-[#39393d]'
					: 'bg-[#e9e9ea]'
		}`}
		onClick={e => {
			e.stopPropagation();
			triggerHaptic('medium');
			onChange(!checked);
		}}
		onKeyDown={e => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				triggerHaptic('medium');
				onChange(!checked);
			}
		}}
		role="switch"
		aria-checked={checked}
		aria-label={label}
		tabIndex={0}
	>
		<div
			className={`w-[27px] h-[27px] @xl:w-[18px] @xl:h-[18px] bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.2)] transform transition-transform duration-300 ${
				checked ? 'translate-x-[20px] @xl:translate-x-[16px]' : 'translate-x-0'
			}`}
		/>
	</div>
);

export const WallpaperOption = ({
	src,
	label,
	active,
	onClick,
}: {
	src: string;
	label: string;
	active: boolean;
	onClick: () => void;
	darkMode?: boolean;
}) => (
	<button
		type="button"
		className={`relative aspect-[16/10] rounded-xl overflow-hidden transition-all duration-200 group border ${active ? 'ring-2 ring-ios-blue ring-offset-2 ring-offset-white dark:ring-offset-[#1c1c1e] border-transparent' : 'border-black/5 dark:border-white/10 hover:scale-[1.02]'}`}
		onClick={() => {
			triggerHaptic('light');
			onClick();
		}}
	>
		{isImageWallpaper(src) ? (
			// eslint-disable-next-line @next/next/no-img-element
			<img src={src} alt={label} className="w-full h-full object-cover" />
		) : (
			<div className="w-full h-full" style={{ background: src }}></div>
		)}

		<div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/70 to-transparent">
			<span className="text-white text-xs font-medium drop-shadow-md px-1">{label}</span>
		</div>

		{active && (
			<div className="absolute top-2 right-2 bg-ios-blue text-white rounded-full w-5 h-5 flex items-center justify-center shadow-md text-xs">
				<Check aria-hidden="true" size={12} />
			</div>
		)}
	</button>
);

export const ProfileHeader = ({
	darkMode,
	onClick,
}: {
	darkMode: boolean;
	onClick?: () => void;
}) => {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;

	return (
		<button
			type="button"
			onClick={() => {
				if (onClick) {
					triggerHaptic('light');
					onClick();
				}
			}}
			className="w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] md:w-full md:max-w-2xl mx-4 sm:mx-6 md:mx-auto mb-6 flex items-center gap-4 px-4 py-3 text-left rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/5 dark:border-white/10 cursor-pointer active:scale-[0.99] transition-all"
		>
			<div className="relative shrink-0">
				<div className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-xl font-bold shadow-md">
					U
				</div>
			</div>
			<div className="flex-1 min-w-0">
				<h2 className={`text-lg font-semibold tracking-tight ${theme.text}`}>User</h2>
				<p className="text-xs text-gray-500 dark:text-gray-400 truncate">
					Apple ID, iCloud+, Media &amp; Purchases
				</p>
			</div>
			<ChevronRight
				aria-hidden="true"
				size={15}
				strokeWidth={2.2}
				className="text-[#c7c7cc] dark:text-[#545458]"
			/>
		</button>
	);
};
