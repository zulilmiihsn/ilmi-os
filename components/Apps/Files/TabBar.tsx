'use client';

import { useId } from 'react';
import { triggerHaptic } from '@/utils/haptic';

type FilesTabId = 'recents' | 'shared' | 'browse';

interface TabBarProps {
	activeTab: FilesTabId;
	onTabChange: (tab: FilesTabId) => void;
	collapsed?: boolean;
}

const TABS: { id: FilesTabId; label: string }[] = [
	{ id: 'recents', label: 'Recents' },
	{ id: 'shared', label: 'Shared' },
	{ id: 'browse', label: 'Browse' },
];

function renderTabIcon(id: FilesTabId, isActive: boolean, recentsMaskId: string) {
	switch (id) {
		case 'recents':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="none">
					<defs>
						<mask id={recentsMaskId}>
							<rect width="24" height="24" fill="white" />
							<path
								d="M12 7v5.2l3.4 2"
								stroke="black"
								strokeWidth="2.1"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</mask>
					</defs>
					<circle cx="12" cy="12" r="9.5" fill="currentColor" mask={`url(#${recentsMaskId})`} />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.7"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="12" cy="12" r="9.25" />
					<path d="M12 7.2V12l3.2 1.9" />
				</svg>
			);
		case 'shared':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
					<circle cx="9.2" cy="8.5" r="3.4" />
					<path d="M2.6 19.2c0-3.2 2.9-5.4 6.6-5.4s6.6 2.2 6.6 5.4c0 .5-.4.8-.9.8H3.5c-.5 0-.9-.3-.9-.8Z" />
					<circle cx="16.4" cy="9.6" r="2.6" />
					<path d="M16.2 13.7c2.7.2 5.2 1.9 5.2 4.7 0 .5-.4.8-.9.8h-3.6c.1-.3.1-.6.1-.9 0-1.9-.6-3.4-1.7-4.5.3-.1.6-.1.9-.1Z" />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.7"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="9.2" cy="8.5" r="3.2" />
					<path d="M3 19.2c0-2.9 2.7-5 6.2-5s6.2 2.1 6.2 5" />
					<circle cx="16.5" cy="9.5" r="2.4" />
					<path d="M17.2 14.3c2.2.5 3.8 2.1 3.8 4.4" />
				</svg>
			);
		case 'browse':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
					<path d="M3.5 5.25C2.67 5.25 2 5.92 2 6.75v10.75C2 18.88 3.12 20 4.5 20h15c1.38 0 2.5-1.12 2.5-2.5V9.25c0-1.38-1.12-2.5-2.5-2.5h-7.35a1.5 1.5 0 0 1-1.18-.58l-.68-.86a1.5 1.5 0 0 0-1.18-.56H3.5Z" />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.7"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<path d="M3.5 5.5h5.2c.46 0 .89.21 1.17.57l.86 1.1c.28.36.71.58 1.17.58H19.5A2 2 0 0 1 21.5 9.75v7.75a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z" />
				</svg>
			);
	}
}

export default function TabBar({ activeTab, onTabChange, collapsed = false }: TabBarProps) {
	const recentsMaskId = useId();
	const activeIndex = Math.max(
		0,
		TABS.findIndex(t => t.id === activeTab)
	);

	return (
		<div
			role="tablist"
			aria-label="Files navigation"
			data-collapsed={collapsed ? 'true' : 'false'}
			className="absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none"
		>
			<div
				className={`ios-glass-pill pointer-events-auto relative mx-auto rounded-full p-1 grid grid-cols-3 items-center transition-[height,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
					collapsed ? 'h-[44px] max-w-[230px]' : 'h-[58px] max-w-full'
				}`}
			>
				<span
					aria-hidden="true"
					className="ios-glass-tab-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
					style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
				/>
				{TABS.map(tab => {
					const isActive = activeTab === tab.id;
					return (
						<button
							key={tab.id}
							type="button"
							role="tab"
							aria-selected={isActive}
							aria-label={tab.label}
							onClick={() => {
								triggerHaptic('light');
								onTabChange(tab.id);
							}}
							className={`relative z-10 h-full rounded-full flex flex-col items-center justify-center transition-[color,gap] duration-200 active:scale-95 ${
								collapsed ? 'gap-0' : 'gap-[2px]'
							} ${isActive ? 'text-ios-blue' : 'text-ios-gray'}`}
						>
							{renderTabIcon(tab.id, isActive, recentsMaskId)}
							<span
								className={`block text-[10px] font-medium leading-[12px] tracking-tight overflow-hidden transition-[max-height,opacity] duration-200 ${
									collapsed ? 'max-h-0 opacity-0' : 'max-h-[12px] opacity-100'
								}`}
							>
								{tab.label}
							</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
