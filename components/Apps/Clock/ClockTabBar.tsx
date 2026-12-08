'use client';

import { memo, useId } from 'react';
import { triggerHaptic } from '@/utils/haptic';

type TabType = 'world' | 'alarms' | 'stopwatch' | 'timers';

interface ClockTabBarProps {
	activeTab: TabType;
	onTabChange: (tab: TabType) => void;
}

const tabs: { id: TabType; label: string; icon: 'world' | 'alarm' | 'stopwatch' | 'timer' }[] = [
	{ id: 'world', label: 'World Clock', icon: 'world' },
	{ id: 'alarms', label: 'Alarms', icon: 'alarm' },
	{ id: 'stopwatch', label: 'Stopwatch', icon: 'stopwatch' },
	{ id: 'timers', label: 'Timers', icon: 'timer' },
];

function ClockTabBar({ activeTab, onTabChange }: ClockTabBarProps) {
	const maskId = useId();
	const activeIndex = Math.max(
		0,
		tabs.findIndex(t => t.id === activeTab)
	);

	const renderIcon = (icon: string, isActive: boolean) => {
		const className = 'w-6 h-6';

		switch (icon) {
			case 'world':
				return isActive ? (
					<svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
						<defs>
							<mask id={`${maskId}-world`}>
								<rect width="24" height="24" fill="white" />
								<path
									d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 4 9.5 14.5 14.5 0 0 1-4 9.5 14.5 14.5 0 0 1-4-9.5 14.5 14.5 0 0 1 4-9.5Z"
									stroke="black"
									strokeWidth="1.7"
								/>
							</mask>
						</defs>
						<circle cx="12" cy="12" r="9.6" fill="currentColor" mask={`url(#${maskId}-world)`} />
					</svg>
				) : (
					<svg
						aria-hidden="true"
						className={className}
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						viewBox="0 0 24 24"
					>
						<circle cx="12" cy="12" r="9.5" />
						<path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 4 9.5 14.5 14.5 0 0 1-4 9.5 14.5 14.5 0 0 1-4-9.5 14.5 14.5 0 0 1 4-9.5z" />
					</svg>
				);
			case 'alarm':
				return isActive ? (
					<svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
						<defs>
							<mask id={`${maskId}-alarm`}>
								<rect width="24" height="24" fill="white" />
								<path
									d="M12 9v4l2.7 1.6"
									stroke="black"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</mask>
						</defs>
						<path
							d="M5.6 6.2L3.8 4M18.4 6.2l1.8-2.2M8.8 19.6l-1.5 2M15.2 19.6l1.5 2"
							stroke="currentColor"
							strokeWidth="2.1"
							strokeLinecap="round"
						/>
						<circle cx="12" cy="13" r="7.5" fill="currentColor" mask={`url(#${maskId}-alarm)`} />
					</svg>
				) : (
					<svg
						aria-hidden="true"
						className={className}
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						strokeLinecap="round"
						strokeLinejoin="round"
						viewBox="0 0 24 24"
					>
						<circle cx="12" cy="13" r="7" />
						<path d="M12 13V9.5M12 13l2.5 1.5" />
						<path d="M5.6 6.6L3.8 4M18.4 6.6l1.8-2.6" />
						<path d="M9 20l-1.5 2M15 20l1.5 2" />
					</svg>
				);
			case 'stopwatch':
				return isActive ? (
					<svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
						<defs>
							<mask id={`${maskId}-stopwatch`}>
								<rect width="24" height="24" fill="white" />
								<path
									d="M12 8.8V13l2.6 2"
									stroke="black"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</mask>
						</defs>
						<path
							d="M9.8 2.5h4.4M12 2.5V6M18.2 7l1.6-1.6"
							stroke="currentColor"
							strokeWidth="2.1"
							strokeLinecap="round"
						/>
						<circle
							cx="12"
							cy="13"
							r="7.5"
							fill="currentColor"
							mask={`url(#${maskId}-stopwatch)`}
						/>
					</svg>
				) : (
					<svg
						aria-hidden="true"
						className={className}
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						strokeLinecap="round"
						strokeLinejoin="round"
						viewBox="0 0 24 24"
					>
						<circle cx="12" cy="13" r="7" />
						<path d="M12 13V9M12 13l2.5 2" />
						<path d="M10 2.5h4M12 2.5V6" />
						<path d="M18.2 7.2l1.6-1.6" />
					</svg>
				);
			case 'timer':
				return isActive ? (
					<svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
						<defs>
							<mask id={`${maskId}-timer`}>
								<rect width="24" height="24" fill="white" />
								<path d="M12 8.2V13" stroke="black" strokeWidth="2.1" strokeLinecap="round" />
							</mask>
						</defs>
						<path
							d="M9.8 2.5h4.4M12 2.5V6"
							stroke="currentColor"
							strokeWidth="2.1"
							strokeLinecap="round"
						/>
						<circle cx="12" cy="13" r="7.5" fill="currentColor" mask={`url(#${maskId}-timer)`} />
					</svg>
				) : (
					<svg
						aria-hidden="true"
						className={className}
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						strokeLinecap="round"
						strokeLinejoin="round"
						viewBox="0 0 24 24"
					>
						<circle cx="12" cy="13" r="7" />
						<path d="M12 13V8.5" />
						<path d="M10 2.5h4M12 2.5V6" />
					</svg>
				);
			default:
				return null;
		}
	};

	return (
		<div
			role="tablist"
			aria-label="Clock sections"
			className="@xl:hidden ios-floating-dock-inset pb-safe absolute bottom-0 inset-x-0 z-20 pointer-events-none px-3.5 pt-1.5 select-none"
		>
			<div className="ios-glass-pill-dark pointer-events-auto relative h-[58px] rounded-full p-1 grid grid-cols-4 items-center">
				<span
					aria-hidden="true"
					className="ios-glass-tab-active-dark pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
					style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
				/>
				{tabs.map(tab => {
					const isActive = activeTab === tab.id;
					return (
						<button
							key={tab.id}
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onTabChange(tab.id);
							}}
							className={`relative z-10 h-full rounded-full flex flex-col items-center justify-center gap-[2px] transition-colors duration-200 active:scale-95 ${
								isActive ? 'text-[#ff9f0a]' : 'text-[#8e8e93]'
							}`}
							role="tab"
							aria-selected={isActive}
							aria-label={tab.label}
						>
							{renderIcon(tab.icon, isActive)}
							<span className="text-[10px] font-medium leading-[12px] tracking-tight">
								{tab.label}
							</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}

export default memo(ClockTabBar);
