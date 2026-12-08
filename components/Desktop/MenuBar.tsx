'use client';

import type React from 'react';
import { useCallback, useState, useEffect, useRef } from 'react';
import ControlCenter from './ControlCenter';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useWindowsStore } from '@/stores/windows';
import MenuDropdown, { type MenuItem } from './MenuDropdown';
import Spotlight from './Spotlight';
import SystemTray, { type TrayPopover } from './MenuBar/SystemTray';
import DesktopNotificationCenter from './MenuBar/DesktopNotificationCenter';
import { buildMenus } from './MenuBar/menuData';
import { useSystemStatus } from './MenuBar/useSystemStatus';

const MENU_ORDER = ['apple', 'app', 'file', 'edit', 'view', 'window', 'help'] as const;
const EMPTY_MENU_ITEMS: MenuItem[] = [];

export default function MenuBar() {
	const { batteryCharging, batteryColor, batteryFillWidth } = useSystemStatus();

	// Spotlight, Notification Center & Right Tray Popovers
	const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
	const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
	const [activeTrayPopover, setActiveTrayPopover] = useState<TrayPopover>(null);

	// Menu State
	const [activeMenu, setActiveMenu] = useState<string | null>(null);
	const menuBarRef = useRef<HTMLDivElement>(null);
	const menuButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

	const windows = useWindowsStore(state => state.windows);
	const closeWindow = useWindowsStore(state => state.closeWindow);
	const minimizeWindow = useWindowsStore(state => state.minimizeWindow);
	const maximizeWindow = useWindowsStore(state => state.maximizeWindow);
	const focusWindow = useWindowsStore(state => state.focusWindow);
	const openWindow = useWindowsStore(state => state.openWindow);
	const updateWindow = useWindowsStore(state => state.updateWindow);

	const activeWindow = windows.find(w => w.isFocused && !w.isMinimized);
	const activeAppName = activeWindow?.title || 'Finder';

	const toggleControlCenter = useControlCenterStore(state => state.toggle);
	const closeControlCenter = useControlCenterStore(state => state.close);

	useEffect(() => {
		function handleClickOutside(event: MouseEvent) {
			if (menuBarRef.current && !menuBarRef.current.contains(event.target as Node)) {
				setActiveMenu(null);
				setActiveTrayPopover(null);
			}
		}
		document.addEventListener('mousedown', handleClickOutside);
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
		};
	}, []);

	// Authentic macOS ArrowLeft / ArrowRight switching while a top menu is open
	useEffect(() => {
		if (!activeMenu) return;
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
			const idx = MENU_ORDER.indexOf(activeMenu as (typeof MENU_ORDER)[number]);
			if (idx < 0) return;
			e.preventDefault();
			const nextIdx =
				e.key === 'ArrowRight'
					? (idx + 1) % MENU_ORDER.length
					: (idx - 1 + MENU_ORDER.length) % MENU_ORDER.length;
			const nextKey = MENU_ORDER[nextIdx];
			if (nextKey) setActiveMenu(nextKey);
		}
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [activeMenu]);

	const handleToggleSpotlight = useCallback(() => {
		setActiveMenu(null);
		setActiveTrayPopover(null);
		setIsNotificationCenterOpen(false);
		closeControlCenter();
		setIsSpotlightOpen(prev => !prev);
	}, [closeControlCenter]);

	const handleCloseMenu = useCallback(() => setActiveMenu(null), []);
	const handleCloseTrayPopover = useCallback(() => setActiveTrayPopover(null), []);
	const handleCloseNotificationCenter = useCallback(() => setIsNotificationCenterOpen(false), []);
	const handleCloseSpotlight = useCallback(() => setIsSpotlightOpen(false), []);
	const handleOpenSpotlight = useCallback(() => setIsSpotlightOpen(true), []);

	useEffect(() => {
		window.addEventListener('ilmi:toggle-spotlight', handleToggleSpotlight);
		return () => window.removeEventListener('ilmi:toggle-spotlight', handleToggleSpotlight);
	}, [handleToggleSpotlight]);

	function handleToggleControlCenter(e: React.MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		setActiveMenu(null);
		setActiveTrayPopover(null);
		setIsNotificationCenterOpen(false);
		setIsSpotlightOpen(false);
		toggleControlCenter();
	}

	function handleToggleTrayPopover(popover: Exclude<TrayPopover, null>) {
		setActiveMenu(null);
		setIsNotificationCenterOpen(false);
		setIsSpotlightOpen(false);
		closeControlCenter();
		setActiveTrayPopover(prev => (prev === popover ? null : popover));
	}

	function handleToggleNotificationCenter() {
		setActiveMenu(null);
		setActiveTrayPopover(null);
		setIsSpotlightOpen(false);
		closeControlCenter();
		setIsNotificationCenterOpen(prev => !prev);
	}

	const menus = buildMenus({
		activeAppName,
		activeWindow,
		windows,
		openWindow,
		closeWindow,
		minimizeWindow,
		maximizeWindow,
		focusWindow,
		updateWindow,
		onOpenSpotlight: handleOpenSpotlight,
	});

	const handleMenuClick = (menuId: string) => {
		setActiveTrayPopover(null);
		setIsNotificationCenterOpen(false);
		closeControlCenter();
		setActiveMenu(activeMenu === menuId ? null : menuId);
	};

	const handleMenuHover = (menuId: string) => {
		if (activeMenu) {
			setActiveMenu(menuId);
		}
	};

	return (
		<>
			<div
				ref={menuBarRef}
				className="macos-menubar fixed top-0 left-0 right-0 h-[28px] flex items-center justify-between px-3.5 text-[13px] z-[9999] select-none"
			>
				{/* Left: App Menu (no idle hover box — highlight only when active, like real macOS) */}
				<div className="flex items-center gap-0.5 h-full">
					{/* Apple Logo */}
					<div className="relative h-full flex items-center">
						<button
							ref={el => {
								menuButtonRefs.current.apple = el;
							}}
							type="button"
							className={`h-[22px] px-2 flex items-center justify-center rounded-[4px] transition-colors cursor-default ${activeMenu === 'apple' ? 'bg-black/12 dark:bg-white/18' : ''}`}
							onClick={() => handleMenuClick('apple')}
							onMouseEnter={() => handleMenuHover('apple')}
							aria-label="Apple menu"
							aria-expanded={activeMenu === 'apple'}
							aria-haspopup="menu"
						>
							<svg
								className="w-[12.5px] h-[14px] -translate-y-[2px] fill-current text-black dark:text-white block"
								viewBox="3.5 1.8 17 20.4"
								aria-hidden="true"
							>
								<path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
							</svg>
						</button>
						<MenuDropdown
							items={
								activeMenu === 'apple'
									? (menus.apple?.getItems() ?? EMPTY_MENU_ITEMS)
									: EMPTY_MENU_ITEMS
							}
							isOpen={activeMenu === 'apple'}
							onClose={handleCloseMenu}
							onRestoreFocus={() => menuButtonRefs.current.apple?.focus({ preventScroll: true })}
						/>
					</div>

					{/* Standard Menus */}
					{Object.keys(menus)
						.filter(key => key !== 'apple')
						.map(key => {
							const menu = menus[key];
							if (!menu) return null;
							return (
								<div key={key} className="relative h-full flex items-center">
									<button
										ref={el => {
											menuButtonRefs.current[key] = el;
										}}
										type="button"
										aria-expanded={activeMenu === key}
										aria-haspopup="menu"
										className={`h-[22px] px-2.5 my-auto flex items-center rounded-[4px] transition-colors cursor-default text-black dark:text-white leading-none ${
											activeMenu === key ? 'bg-black/12 dark:bg-white/18' : ''
										} ${menu.bold ? 'font-bold' : 'font-medium'}`}
										onClick={() => handleMenuClick(key)}
										onMouseEnter={() => handleMenuHover(key)}
									>
										{menu.label}
									</button>
									<MenuDropdown
										items={activeMenu === key ? menu.getItems() : EMPTY_MENU_ITEMS}
										isOpen={activeMenu === key}
										onClose={handleCloseMenu}
										onRestoreFocus={() =>
											menuButtonRefs.current[key]?.focus({ preventScroll: true })
										}
									/>
								</div>
							);
						})}
				</div>

				{/* Right: System Icons */}
				<SystemTray
					isSpotlightOpen={isSpotlightOpen}
					onToggleSpotlight={handleToggleSpotlight}
					isNotificationCenterOpen={isNotificationCenterOpen}
					onToggleNotificationCenter={handleToggleNotificationCenter}
					activeTrayPopover={activeTrayPopover}
					onToggleTrayPopover={handleToggleTrayPopover}
					onCloseTrayPopover={handleCloseTrayPopover}
					batteryCharging={batteryCharging}
					batteryColor={batteryColor}
					batteryFillWidth={batteryFillWidth}
					onToggleControlCenter={handleToggleControlCenter}
				/>
			</div>

			<ControlCenter />
			<DesktopNotificationCenter
				isOpen={isNotificationCenterOpen}
				onClose={handleCloseNotificationCenter}
				batteryLevel={batteryFillWidth}
				batteryCharging={batteryCharging}
			/>
			<Spotlight isOpen={isSpotlightOpen} onClose={handleCloseSpotlight} />
		</>
	);
}
