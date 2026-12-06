'use client';

import { useEffect, useRef } from 'react';
import { useSettingsStore } from '../../stores/settings';
import { createUniqueFolder } from '../../utils/fileSystem';
import { cleanUpDesktopPositions } from '../../utils/desktopIconPositions';

interface ContextMenuProps {
	x: number;
	y: number;
	onClose: () => void;
}

function dispatchOpenApp(appId: string): void {
	window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
}

export default function ContextMenu({ x, y, onClose }: ContextMenuProps) {
	const menuRef = useRef<HTMLDivElement>(null);
	const darkMode = useSettingsStore(state => state.darkMode);

	// Adjust position if menu goes off-screen
	useEffect(() => {
		if (menuRef.current) {
			const rect = menuRef.current.getBoundingClientRect();
			const windowWidth = window.innerWidth;
			const windowHeight = window.innerHeight;

			const width = rect.width;
			const height = rect.height;

			let finalX = x;
			let finalY = y;

			if (finalX + width > windowWidth - 4) {
				finalX = x - width;
			}
			if (finalY + height > windowHeight - 4) {
				finalY = y - height;
			}

			finalX = Math.max(4, finalX);
			finalY = Math.max(32, finalY);

			menuRef.current.style.left = `${finalX}px`;
			menuRef.current.style.top = `${finalY}px`;
		}
	}, [x, y]);

	// Close on Escape.
	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') onClose();
		}
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [onClose]);

	const menuItems: (
		| { type: 'separator' }
		| { type?: 'item'; label: string; action: () => void; disabled?: boolean }
	)[] = [
		{
			label: 'New Folder',
			action: () => {
				createUniqueFolder('Untitled Folder', 'folder-desktop');
			},
		},
		{
			label: 'Clean Up',
			action: () => {
				cleanUpDesktopPositions();
			},
		},
		{
			label: 'Open Finder',
			action: () => dispatchOpenApp('finder'),
		},
		{ type: 'separator' },
		{
			label: 'Change Wallpaper...',
			action: () => dispatchOpenApp('settings'),
		},
		{
			label: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
			action: () => useSettingsStore.getState().toggleDarkMode(),
		},
		{ type: 'separator' },
		{
			label: 'Get Info',
			action: () => dispatchOpenApp('settings'),
		},
		{
			label: 'Open Terminal',
			action: () => dispatchOpenApp('terminal'),
		},
	];

	return (
		<div
			ref={menuRef}
			role="menu"
			aria-label="Desktop context menu"
			className="fixed z-[9999] min-w-[216px] p-1.5 rounded-xl bg-white/72 dark:bg-[#1e1e20]/74 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] text-[13px] leading-snug select-none animate-in fade-in zoom-in-95 duration-150"
			style={{
				left: Math.max(4, x),
				top: Math.max(32, y),
			}}
		>
			{menuItems.map((item, index) => {
				if (item.type === 'separator') {
					return (
						<div
							key={index}
							role="separator"
							className="h-px my-1 mx-2 bg-black/10 dark:bg-white/10"
						/>
					);
				}

				return (
					<button
						key={index}
						type="button"
						role="menuitem"
						disabled={item.disabled}
						className={`
							w-full text-left px-3 py-1.5 rounded-[7px] cursor-default
							flex items-center justify-between
							${item.disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-ios-blue hover:text-white focus-visible:bg-ios-blue focus-visible:text-white active:scale-[0.98]'}
							text-gray-900 dark:text-gray-100 transition-colors duration-75 focus:outline-none
						`}
						onClick={e => {
							e.stopPropagation();
							if (!item.disabled) {
								item.action();
								onClose();
							}
						}}
					>
						<span>{item.label}</span>
					</button>
				);
			})}
		</div>
	);
}
