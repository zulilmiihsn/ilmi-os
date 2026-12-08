'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
	AlertCircle,
	Battery,
	Bell,
	Bluetooth,
	ChevronLeft,
	ChevronRight,
	Images,
	Info,
	Moon,
	Search,
	Server,
	SunMoon,
	Wifi,
	X,
	type LucideIcon,
} from 'lucide-react';
import { useSettingsStore } from '../../stores/settings';
import { useControlCenterStore } from '../../stores/controlCenter';
import { useNotificationsStore } from '../../stores/notifications';
import { triggerHaptic } from '../../utils/haptic';
import { subscribeFileSystemChanged } from '../../utils/fileSystem';
import { compressImageFile, subscribePhotosChanged } from '../../utils/photoStorage';
import { useRestoreFocus } from '../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../utils/hooks/useFocusTrap';
import {
	SETTINGS_THEME,
	Section,
	ListItem,
	Toggle,
} from './Settings/SettingsPrimitives';
import { AboutDialog } from './Settings/AboutDialog';
import { FocusView, NotificationsView, StorageView } from './Settings/SettingsSubViews';
import {
	AboutPaneView,
	AccountPaneView,
	AppearanceDesktopExtras,
	BatteryPaneView,
	BluetoothPaneView,
	DisplayPaneView,
	GeneralPaneView,
	WallpaperPaneView,
	WifiPaneView,
	type WallpaperPreset,
} from './Settings/SettingsDesktopViews';
import {
	computeStorageBreakdown,
	formatStorageSummary,
	type StorageBreakdown,
} from './Settings/storageMetrics';

type SettingsPane =
	| 'root'
	| 'account'
	| 'general'
	| 'display'
	| 'wallpaper'
	| 'notifications'
	| 'focus'
	| 'wifi'
	| 'bluetooth'
	| 'battery'
	| 'storage'
	| 'about';

interface SidebarCategory {
	id: SettingsPane;
	label: string;
	icon: LucideIcon;
	badgeColor: string;
	group: number;
	keywords: string[];
	trailing?: string;
}

const WALLPAPERS: WallpaperPreset[] = [
	{ src: '/media/Wallpaper-desktop-1.webp', label: 'Big Sur' },
	{ src: '/media/Wallpaper-1.webp', label: 'Dark Stream' },
	{ src: 'linear-gradient(to right, #ff7e5f, #feb47b)', label: 'Sunset' },
	{ src: 'linear-gradient(to right, #4facfe, #00f2fe)', label: 'Ocean' },
	{ src: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', label: 'Plum' },
	{ src: 'linear-gradient(to top, #30cfd0 0%, #330867 100%)', label: 'Aurora' },
];

const MOBILE_PANE_TITLES: Record<SettingsPane, string> = {
	root: 'Settings',
	account: 'Apple Account',
	general: 'General',
	display: 'Display & Brightness',
	wallpaper: 'Wallpaper',
	notifications: 'Notifications',
	focus: 'Focus',
	wifi: 'Wi-Fi',
	bluetooth: 'Bluetooth',
	battery: 'Battery',
	storage: 'Storage',
	about: 'About',
};

const DESKTOP_PANE_TITLES: Record<SettingsPane, string> = {
	root: 'Appearance',
	account: 'Apple Account',
	general: 'General',
	display: 'Display & Brightness',
	wallpaper: 'Wallpaper',
	notifications: 'Notifications',
	focus: 'Focus',
	wifi: 'Wi-Fi',
	bluetooth: 'Bluetooth',
	battery: 'Battery',
	storage: 'Storage',
	about: 'About',
};

export default function Settings() {
	const {
		darkMode,
		setDarkMode,
		toggleDarkMode,
		glassTint,
		setGlassTint,
		wallpaper,
		setWallpaper,
		notificationsEnabled,
		userName,
		userAvatar,
		passcodeHash,
		reopenWindows,
		setUserName,
		setUserAvatar,
		setPasscode,
		setReopenWindows,
	} = useSettingsStore();
	const { focusMode, activeFocus, wifi, bluetooth, lowPowerMode } = useControlCenterStore();
	const notificationsCount = useNotificationsStore(state => state.notifications.length);

	const [activePane, setActivePane] = useState<SettingsPane>('root');
	const [parentPane, setParentPane] = useState<SettingsPane>('root');
	const [searchQuery, setSearchQuery] = useState('');
	const [sidebarSearch, setSidebarSearch] = useState('');
	const [showAbout, setShowAbout] = useState(false);
	const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'done'>('idle');
	const [settingsError, setSettingsError] = useState<string | null>(null);
	const [storageBreakdown, setStorageBreakdown] = useState<StorageBreakdown>(() =>
		computeStorageBreakdown()
	);

	const aboutRef = useRef<HTMLDivElement>(null);
	const wallpaperInputRef = useRef<HTMLInputElement>(null);
	useRestoreFocus(showAbout, aboutRef);
	useFocusTrap(showAbout, aboutRef);

	const updateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => {
		return () => {
			if (updateTimer.current) clearTimeout(updateTimer.current);
		};
	}, []);

	const refreshStorage = useCallback(() => {
		setStorageBreakdown(computeStorageBreakdown());
	}, []);

	useEffect(() => {
		refreshStorage();
		const stopFs = subscribeFileSystemChanged(refreshStorage);
		const stopPhotos = subscribePhotosChanged(refreshStorage);
		return () => {
			stopFs();
			stopPhotos();
		};
	}, [refreshStorage]);

	const checkForUpdates = () => {
		if (updateState === 'checking') return;
		triggerHaptic('light');
		setUpdateState('checking');
		updateTimer.current = setTimeout(() => {
			updateTimer.current = null;
			setUpdateState('done');
		}, 1200);
	};

	const handleCustomWallpaperChange = async (file: File) => {
		if (!file.type.startsWith('image/')) {
			setSettingsError('Please choose a valid image file for your wallpaper.');
			return;
		}
		setSettingsError(null);
		try {
			const compressed = await compressImageFile(file, 1440, 0.8);
			setWallpaper(compressed);
			refreshStorage();
		} catch (error) {
			setSettingsError(
				error instanceof Error ? error.message : 'Could not apply custom wallpaper.'
			);
		}
	};

	const isCustomWallpaper =
		wallpaper.startsWith('data:image/') || !WALLPAPERS.some(wp => wp.src === wallpaper);
	const currentWallpaperLabel =
		WALLPAPERS.find(wp => wp.src === wallpaper)?.label ?? (isCustomWallpaper ? 'Custom' : 'Wallpaper');

	const q = searchQuery.trim().toLowerCase();

	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const storageSummary = formatStorageSummary(storageBreakdown);
	const notificationsSummary = notificationsEnabled
		? notificationsCount > 0
			? `${notificationsCount}`
			: 'On'
		: 'Off';
	const focusSummary = focusMode && activeFocus ? activeFocus : 'Off';

	interface MobileSearchEntry {
		id: SettingsPane;
		label: string;
		subtitle: string;
		iconClass: string;
		iconColor: string;
		value?: string;
		keywords: string[];
	}

	const mobileSearchEntries: MobileSearchEntry[] = [
		{
			id: 'account',
			label: userName,
			subtitle: 'Apple Account, iCloud+ & Passcode',
			iconClass: 'info-circle',
			iconColor: 'bg-ios-blue',
			keywords: ['apple account', 'icloud', 'passcode', 'profile', 'avatar', 'handle', 'recovery'],
		},
		{
			id: 'wifi',
			label: 'Wi-Fi',
			subtitle: 'Network & connectivity',
			iconClass: 'wifi',
			iconColor: 'bg-ios-blue',
			value: wifi ? 'iLmi Network' : 'Off',
			keywords: ['network', 'internet', 'wireless', 'connectivity'],
		},
		{
			id: 'bluetooth',
			label: 'Bluetooth',
			subtitle: 'Wireless devices & AirDrop',
			iconClass: 'bluetooth',
			iconColor: 'bg-ios-blue',
			value: bluetooth ? 'On' : 'Off',
			keywords: ['airdrop', 'wireless', 'devices', 'connectivity'],
		},
		{
			id: 'notifications',
			label: 'Notifications',
			subtitle: 'Alerts, banners & test delivery',
			iconClass: 'bell',
			iconColor: 'bg-ios-red',
			value: notificationsSummary,
			keywords: ['alerts', 'banners', 'delivery', 'notification center'],
		},
		{
			id: 'focus',
			label: 'Focus',
			subtitle: 'Do Not Disturb, Work, Personal, Sleep',
			iconClass: 'moon',
			iconColor: 'bg-ios-indigo',
			value: focusSummary,
			keywords: ['do not disturb', 'dnd', 'work', 'personal', 'sleep'],
		},
		{
			id: 'general',
			label: 'General',
			subtitle: 'About, Software Update, Storage & Reset',
			iconClass: 'gear',
			iconColor: 'bg-[#8e8e93]',
			keywords: ['about', 'software update', 'version', 'backup', 'reset', 'time machine'],
		},
		{
			id: 'display',
			label: 'Display & Brightness',
			subtitle: 'Appearance, Dark Mode, Brightness & Liquid Glass',
			iconClass: 'sun',
			iconColor: 'bg-ios-blue',
			value: darkMode ? 'Dark' : 'Light',
			keywords: ['appearance', 'dark mode', 'light mode', 'theme', 'brightness', 'liquid glass', 'glass tint', 'clear', 'tinted'],
		},
		{
			id: 'wallpaper',
			label: 'Wallpaper',
			subtitle: 'Choose a New Wallpaper & built-in gallery',
			iconClass: 'images',
			iconColor: 'bg-[#30b0c7]',
			value: currentWallpaperLabel,
			keywords: ['background', 'big sur', 'dark stream', 'sunset', 'ocean', 'plum', 'aurora', 'custom'],
		},
		{
			id: 'battery',
			label: 'Battery',
			subtitle: 'Battery level & Low Power Mode',
			iconClass: 'battery',
			iconColor: 'bg-ios-green',
			value: lowPowerMode ? 'Low Power' : undefined,
			keywords: ['power', 'energy', 'charging', 'low power mode'],
		},
		{
			id: 'storage',
			label: 'Storage',
			subtitle: 'General · Local storage breakdown & photos',
			iconClass: 'server',
			iconColor: 'bg-[#636366]',
			value: storageSummary,
			keywords: ['files', 'photos', 'notes', 'disk', 'space', 'clear photos', 'backup'],
		},
	];

	const filteredMobileEntries = q
		? mobileSearchEntries.filter(
				entry =>
					entry.label.toLowerCase().includes(q) ||
					entry.subtitle.toLowerCase().includes(q) ||
					entry.keywords.some(kw => kw.includes(q))
			)
		: [];

	const sidebarCategories: SidebarCategory[] = [
		{
			id: 'root',
			label: 'Appearance',
			icon: SunMoon,
			badgeColor: 'bg-[#3a3a3c]',
			group: 0,
			keywords: ['dark mode', 'light mode', 'theme', 'display', 'brightness'],
		},
		{
			id: 'wallpaper',
			label: 'Wallpaper',
			icon: Images,
			badgeColor: 'bg-[#30b0c7]',
			group: 0,
			keywords: ['background', 'big sur', 'dark stream', 'sunset', 'ocean', 'plum', 'aurora', 'custom'],
		},
		{
			id: 'notifications',
			label: 'Notifications',
			icon: Bell,
			badgeColor: 'bg-ios-red',
			group: 1,
			keywords: ['alerts', 'banners', 'test notification', 'delivery'],
			trailing: notificationsEnabled && notificationsCount > 0 ? String(notificationsCount) : undefined,
		},
		{
			id: 'focus',
			label: 'Focus',
			icon: Moon,
			badgeColor: 'bg-ios-indigo',
			group: 1,
			keywords: ['do not disturb', 'work', 'personal', 'sleep', 'dnd'],
			trailing: focusMode && activeFocus ? activeFocus : undefined,
		},
		{
			id: 'wifi',
			label: 'Wi-Fi',
			icon: Wifi,
			badgeColor: 'bg-ios-blue',
			group: 2,
			keywords: ['network', 'internet', 'wireless', 'connectivity'],
			trailing: wifi ? 'On' : 'Off',
		},
		{
			id: 'bluetooth',
			label: 'Bluetooth',
			icon: Bluetooth,
			badgeColor: 'bg-ios-blue',
			group: 2,
			keywords: ['airdrop', 'wireless', 'devices', 'connectivity'],
			trailing: bluetooth ? 'On' : 'Off',
		},
		{
			id: 'battery',
			label: 'Battery',
			icon: Battery,
			badgeColor: 'bg-ios-green',
			group: 3,
			keywords: ['energy', 'power', 'low power mode'],
			trailing: lowPowerMode ? 'Low' : undefined,
		},
		{
			id: 'storage',
			label: 'Storage',
			icon: Server,
			badgeColor: 'bg-[#636366]',
			group: 3,
			keywords: ['files', 'photos', 'notes', 'disk', 'space', 'general'],
		},
		{
			id: 'about',
			label: 'About',
			icon: Info,
			badgeColor: 'bg-ios-gray',
			group: 3,
			keywords: ['general', 'software update', 'version', 'ilmi', 'macos'],
		},
	];

	const sq = sidebarSearch.trim().toLowerCase();
	const filteredSidebarCategories = sidebarCategories.filter(
		cat =>
			!sq ||
			cat.label.toLowerCase().includes(sq) ||
			cat.keywords.some(kw => kw.includes(sq))
	);

	const handleSelectCategory = (id: SettingsPane, from: SettingsPane = 'root') => {
		triggerHaptic('light');
		if (id === 'storage') refreshStorage();
		setParentPane(from);
		setActivePane(id);
	};

	const handleMobileBack = () => {
		triggerHaptic('light');
		const target = parentPane;
		setActivePane(target);
		setParentPane('root');
	};

	return (
		<div className="settings-app @container w-full h-full overflow-hidden font-sans select-none">
			<div
				className={`relative w-full h-full flex flex-col @xl:flex-row overflow-hidden transition-colors duration-300 ${
					darkMode
						? 'bg-black @xl:bg-[#1e1e20] text-white'
						: 'bg-[#f2f2f7] @xl:bg-[#f5f5f7] text-black'
				}`}
			>
				<input
					ref={wallpaperInputRef}
					type="file"
					accept="image/*"
					className="hidden"
					aria-label="Choose custom wallpaper image"
					onChange={e => {
						const file = e.target.files?.[0];
						if (file) void handleCustomWallpaperChange(file);
						e.target.value = '';
					}}
				/>

				{/* Desktop macOS System Settings Sidebar */}
				<aside
					aria-label="Settings categories"
					className={`hidden @xl:flex w-[228px] shrink-0 flex-col border-r overflow-hidden ${
						darkMode
							? 'bg-[#161618] border-white/[0.08]'
							: 'bg-[#f5f5f7] border-black/[0.08]'
					}`}
				>
					{/* Sidebar Search */}
					<div className="px-3 pt-3 pb-2 shrink-0">
						<div
							className={`flex items-center rounded-[7px] px-2.5 h-[30px] border transition-colors ${
								darkMode
									? 'bg-white/[0.07] border-white/[0.08] focus-within:border-[#0a84ff]/70'
									: 'bg-black/[0.05] border-black/[0.07] focus-within:border-[#0a84ff]/70'
							}`}
						>
							<Search aria-hidden="true" size={13} className="text-[#8e8e93] mr-2 shrink-0" />
							<input
								type="search"
								autoComplete="off"
								placeholder="Search"
								aria-label="Search settings"
								value={sidebarSearch}
								onChange={e => setSidebarSearch(e.target.value)}
								className="flex-1 bg-transparent border-none outline-none text-[13px] placeholder-[#8e8e93] min-w-0 appearance-none [&::-webkit-search-cancel-button]:hidden"
							/>
							{sidebarSearch && (
								<button
									type="button"
									onClick={() => setSidebarSearch('')}
									aria-label="Clear search"
									className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 ml-1 shrink-0"
								>
									<X aria-hidden="true" size={12} />
								</button>
							)}
						</div>
					</div>

					{/* Compact Apple Account Row */}
					<div className="px-2.5 pb-2 shrink-0">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setActivePane('account');
							}}
							aria-current={activePane === 'account' ? 'page' : undefined}
							className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[8px] text-left transition-colors active:scale-[0.99] ${
								activePane === 'account'
									? 'bg-[#0a84ff] text-white'
									: darkMode
										? 'hover:bg-white/[0.06]'
										: 'hover:bg-black/[0.05]'
							}`}
						>
							<div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-[13px] font-bold flex items-center justify-center shadow-xs shrink-0">
								{userAvatar ? (
									// eslint-disable-next-line @next/next/no-img-element
									<img
										src={userAvatar}
										alt={userName}
										className="w-full h-full object-cover"
									/>
								) : (
									<span>{userName.trim().charAt(0).toUpperCase() || 'U'}</span>
								)}
							</div>
							<div className="min-w-0 flex-1">
								<span
									className={`block text-[13px] font-semibold leading-tight truncate ${
										activePane === 'account' ? 'text-white' : theme.text
									}`}
								>
									{userName}
								</span>
								<span
									className={`block text-[11px] leading-tight truncate mt-0.5 ${
										activePane === 'account' ? 'text-white/85' : 'text-[#8e8e93]'
									}`}
								>
									Apple Account
								</span>
							</div>
						</button>
					</div>

					<div
						className={`mx-3 mb-1.5 border-t shrink-0 ${
							darkMode ? 'border-white/[0.07]' : 'border-black/[0.07]'
						}`}
					/>

					{/* Category List */}
					<nav className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-0.5">
						{filteredSidebarCategories.length === 0 ? (
							<p className="px-2 py-4 text-center text-[12px] text-[#8e8e93]">No Results</p>
						) : (
							filteredSidebarCategories.map((cat, idx) => {
								const prev = idx > 0 ? filteredSidebarCategories[idx - 1] : undefined;
								const showDivider = Boolean(prev && prev.group !== cat.group);
								const isActive = activePane === cat.id;
								const IconComponent = cat.icon;

								return (
									<React.Fragment key={cat.id}>
										{showDivider && (
											<div
												className={`my-1.5 mx-1 border-t ${
													darkMode ? 'border-white/[0.07]' : 'border-black/[0.06]'
												}`}
											/>
										)}
										<button
											type="button"
											onClick={() => handleSelectCategory(cat.id)}
											aria-current={isActive ? 'page' : undefined}
											className={`w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[7px] text-[13px] transition-colors active:scale-[0.99] ${
												isActive
													? 'bg-[#0a84ff] text-white'
													: darkMode
														? 'text-white/90 hover:bg-white/[0.06]'
														: 'text-black/90 hover:bg-black/[0.05]'
											}`}
										>
											<span
												className={`w-[22px] h-[22px] rounded-[5px] flex items-center justify-center text-white shadow-xs shrink-0 ${cat.badgeColor}`}
											>
												<IconComponent aria-hidden="true" size={13} />
											</span>
											<span className="flex-1 text-left font-medium truncate">{cat.label}</span>
											{cat.trailing && (
												<span
													className={`text-[11px] shrink-0 max-w-[96px] truncate ${
														isActive ? 'text-white/85' : 'text-[#8e8e93]'
													}`}
												>
													{cat.trailing}
												</span>
											)}
										</button>
									</React.Fragment>
								);
							})
						)}
					</nav>
				</aside>

				{/* Main / Right Detail Pane */}
				<div
					className={`flex-1 flex flex-col min-w-0 overflow-hidden ${
						darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-[#f5f5f7]'
					}`}
				>
					{/* Mobile iOS Header */}
					{activePane === 'root' ? (
						<div className={`@xl:hidden pt-4 px-5 pb-2 shrink-0 ${theme.bg}`}>
							<div className="md:max-w-2xl md:mx-auto w-full">
								<h1 className="text-ios-large-title mb-3">{MOBILE_PANE_TITLES[activePane]}</h1>

								<div className="flex items-center rounded-[10px] px-2.5 h-9 bg-[#767680]/12 dark:bg-[#767680]/24">
									<Search aria-hidden="true" size={16} className="text-[#8e8e93] mr-2 shrink-0" />
									<input
										type="text"
										placeholder="Search"
										aria-label="Search settings"
										value={searchQuery}
										onChange={e => setSearchQuery(e.target.value)}
										className="flex-1 bg-transparent border-none outline-none text-[17px] placeholder-[#8e8e93] min-w-0"
									/>
									{searchQuery && (
										<button
											type="button"
											onClick={() => setSearchQuery('')}
											aria-label="Clear search"
											className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 ml-2 shrink-0"
										>
											<X aria-hidden="true" size={14} />
										</button>
									)}
								</div>
							</div>
						</div>
					) : (
						<div
							className={`@xl:hidden shrink-0 border-b backdrop-blur-xl ${
								darkMode
									? 'bg-[#1c1c1e]/92 border-white/10'
									: 'bg-[#f2f2f7]/92 border-black/[0.08]'
							}`}
						>
							<div className="md:max-w-2xl md:mx-auto w-full relative flex items-center justify-center h-11 px-2">
								<button
									type="button"
									onClick={handleMobileBack}
									className="absolute left-2 inline-flex items-center gap-0.5 text-ios-blue text-[17px] leading-none font-normal active:opacity-60 py-2 pr-2"
								>
									<ChevronLeft aria-hidden="true" size={22} strokeWidth={2.2} className="-mr-0.5" />
									<span>{MOBILE_PANE_TITLES[parentPane]}</span>
								</button>
								<h1 className="text-[17px] font-semibold tracking-[-0.02em] truncate px-28 text-center">
									{MOBILE_PANE_TITLES[activePane]}
								</h1>
							</div>
						</div>
					)}

					{/* Desktop macOS Detail Header */}
					<div className="hidden @xl:flex items-center justify-between px-6 pt-5 pb-3 shrink-0">
						<div className="max-w-[680px] mx-auto w-full flex items-center gap-1.5 min-w-0">
							{activePane !== 'root' && (
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										setActivePane('root');
									}}
									aria-label="Settings"
									title="Back to Appearance"
									className={`inline-flex items-center justify-center w-6 h-6 -ml-1 rounded-md transition-colors active:scale-[0.96] shrink-0 ${
										darkMode
											? 'text-white/50 hover:bg-white/10 hover:text-white/90'
											: 'text-black/45 hover:bg-black/[0.06] hover:text-black/85'
									}`}
								>
									<ChevronLeft aria-hidden="true" size={16} />
								</button>
							)}
							<h1 className="text-[18px] font-bold tracking-[-0.015em] leading-tight truncate">
								{DESKTOP_PANE_TITLES[activePane]}
							</h1>
						</div>
					</div>

					{/* Shared Error Banner */}
					{settingsError && (
						<div className="px-5 @xl:px-6 pb-2 shrink-0">
							<div
								role="alert"
								className="md:max-w-2xl md:mx-auto @xl:max-w-[680px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs"
							>
								<div className="flex items-center gap-2 min-w-0">
									<AlertCircle aria-hidden="true" size={14} className="shrink-0" />
									<span className="truncate">{settingsError}</span>
								</div>
								<button
									type="button"
									onClick={() => setSettingsError(null)}
									aria-label="Dismiss error"
									className="p-0.5 rounded hover:bg-red-500/15 shrink-0"
								>
									<X aria-hidden="true" size={13} />
								</button>
							</div>
						</div>
					)}

					{/* Scrollable Content */}
					<div className="flex-1 overflow-y-auto pt-2 @xl:pt-1 @xl:px-6 pb-[max(env(safe-area-inset-bottom),4rem)] @xl:pb-6">
						<div className="@xl:max-w-[680px] @xl:mx-auto w-full">
						{activePane === 'notifications' && (
							<div key="notifications" className="ios-push-right">
								<NotificationsView darkMode={darkMode} />
							</div>
						)}

						{activePane === 'focus' && (
							<div key="focus" className="ios-push-right">
								<FocusView darkMode={darkMode} />
							</div>
						)}

						{activePane === 'storage' && (
							<div key="storage" className="ios-push-right">
								<StorageView
									darkMode={darkMode}
									breakdown={storageBreakdown}
									onRefresh={refreshStorage}
									onStorageError={setSettingsError}
								/>
							</div>
						)}

						{activePane === 'display' && (
							<div key="display" className="ios-push-right">
								<DisplayPaneView
									darkMode={darkMode}
									setDarkMode={setDarkMode}
									glassTint={glassTint}
									setGlassTint={setGlassTint}
								/>
							</div>
						)}

						{activePane === 'general' && (
							<div key="general" className="ios-push-right">
								<GeneralPaneView
									darkMode={darkMode}
									updateState={updateState}
									storageSummary={storageSummary}
									onOpenAboutDialog={() => setShowAbout(true)}
									onCheckUpdates={checkForUpdates}
									onOpenStorage={() => handleSelectCategory('storage', 'general')}
									onStorageError={setSettingsError}
								/>
							</div>
						)}

						{activePane === 'wallpaper' && (
							<div key="wallpaper" className="ios-push-right">
								<WallpaperPaneView
									darkMode={darkMode}
									wallpaper={wallpaper}
									wallpapers={WALLPAPERS}
									isCustomWallpaper={isCustomWallpaper}
									onSelectWallpaper={setWallpaper}
									onPickCustomWallpaper={() => wallpaperInputRef.current?.click()}
								/>
							</div>
						)}

						{activePane === 'wifi' && (
							<div key="wifi" className="ios-push-right">
								<WifiPaneView darkMode={darkMode} />
							</div>
						)}

						{activePane === 'bluetooth' && (
							<div key="bluetooth" className="ios-push-right">
								<BluetoothPaneView darkMode={darkMode} />
							</div>
						)}

						{activePane === 'battery' && (
							<div key="battery" className="ios-push-right">
								<BatteryPaneView darkMode={darkMode} />
							</div>
						)}

						{activePane === 'account' && (
							<div key="account" className="ios-push-right">
								<AccountPaneView
									darkMode={darkMode}
									userName={userName}
									userAvatar={userAvatar}
									passcodeEnabled={passcodeHash !== null}
									reopenWindows={reopenWindows}
									onUpdateUserName={setUserName}
									onUpdateUserAvatar={setUserAvatar}
									onSetPasscode={setPasscode}
									onToggleReopenWindows={setReopenWindows}
									onError={setSettingsError}
								/>
							</div>
						)}

						{activePane === 'about' && (
							<div key="about" className="ios-push-right">
								<AboutPaneView
									darkMode={darkMode}
									updateState={updateState}
									onCheckUpdates={checkForUpdates}
									onOpenAboutDialog={() => setShowAbout(true)}
									onStorageError={setSettingsError}
								/>
							</div>
						)}

						{activePane === 'root' && (
							<>
								{/* Desktop-only Appearance toggle (keeps Dark Mode first .w-[51px].rounded-full switch in DOM on desktop) */}
								<div className="hidden @xl:block">
									<Section title="Appearance" darkMode={darkMode}>
										<ListItem
											label="Dark Mode"
											iconClass="sun-moon"
											iconColor="bg-[#3a3a3c]"
											hasArrow={false}
											darkMode={darkMode}
											isLast
											isLastDesktop
										>
											<Toggle
												checked={darkMode}
												onChange={toggleDarkMode}
												darkMode={darkMode}
												label="Dark Mode"
											/>
										</ListItem>
									</Section>
								</div>

								{/* Desktop-only Appearance cards (Light/Dark preview, Liquid Glass, Brightness, Desktop Wallpaper) */}
								<AppearanceDesktopExtras
									darkMode={darkMode}
									setDarkMode={setDarkMode}
									glassTint={glassTint}
									setGlassTint={setGlassTint}
									wallpaper={wallpaper}
									wallpaperLabel={currentWallpaperLabel}
									onOpenWallpaper={() => handleSelectCategory('wallpaper')}
								/>

								{/* Mobile-only authentic iOS inset-grouped Settings root */}
								<div className="@xl:hidden">
									{q ? (
										filteredMobileEntries.length > 0 ? (
											<Section darkMode={darkMode}>
												{filteredMobileEntries.map((entry, idx) => (
													<ListItem
														key={entry.id}
														label={entry.label}
														subtitle={entry.subtitle}
														value={entry.value}
														iconClass={entry.iconClass}
														iconColor={entry.iconColor}
														darkMode={darkMode}
														onClick={() => handleSelectCategory(entry.id)}
														isLast={idx === filteredMobileEntries.length - 1}
													/>
												))}
											</Section>
										) : (
											<div className="px-5 py-10 text-center text-sm text-[#8e8e93]">
												No Results for &ldquo;{searchQuery.trim()}&rdquo;
											</div>
										)
									) : (
										<>
											{/* Apple Account Profile Card */}
											<button
												type="button"
												onClick={() => handleSelectCategory('account')}
												className="w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] md:w-full md:max-w-2xl mx-4 sm:mx-6 md:mx-auto mb-5 flex items-center gap-3.5 px-4 py-3 text-left rounded-[12px] bg-white dark:bg-[#1c1c1e] border border-black/[0.04] dark:border-white/[0.06] cursor-pointer active:scale-[0.99] transition-all"
											>
												<div className="relative shrink-0">
													<div className="w-[58px] h-[58px] rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-[22px] font-semibold shadow-sm">
														{userAvatar ? (
															// eslint-disable-next-line @next/next/no-img-element
															<img
																src={userAvatar}
																alt={userName}
																className="w-full h-full object-cover"
															/>
														) : (
															<span>{userName.trim().charAt(0).toUpperCase() || 'U'}</span>
														)}
													</div>
												</div>
												<div className="flex-1 min-w-0">
													<h2 className={`text-[19px] font-semibold leading-tight tracking-[-0.02em] truncate ${theme.text}`}>
														{userName}
													</h2>
													<p className="text-[13px] text-[#8e8e93] truncate mt-0.5">
														Apple Account, iCloud+ &amp; Passcode
													</p>
												</div>
												<ChevronRight
													aria-hidden="true"
													size={16}
													strokeWidth={2.2}
													className="text-[#c7c7cc] dark:text-[#545458] shrink-0"
												/>
											</button>

											{/* Group 1: Connectivity (Wi-Fi, Bluetooth) */}
											<Section darkMode={darkMode}>
												<ListItem
													label="Wi-Fi"
													iconClass="wifi"
													iconColor="bg-ios-blue"
													value={wifi ? 'iLmi Network' : 'Off'}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('wifi')}
												/>
												<ListItem
													label="Bluetooth"
													iconClass="bluetooth"
													iconColor="bg-ios-blue"
													value={bluetooth ? 'On' : 'Off'}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('bluetooth')}
													isLast
												/>
											</Section>

											{/* Group 2: Notifications & Focus */}
											<Section darkMode={darkMode}>
												<ListItem
													label="Notifications"
													iconClass="bell"
													iconColor="bg-ios-red"
													value={notificationsSummary}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('notifications')}
												/>
												<ListItem
													label="Focus"
													iconClass="moon"
													iconColor="bg-ios-indigo"
													value={focusSummary}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('focus')}
													isLast
												/>
											</Section>

											{/* Group 3: General, Display & Brightness, Wallpaper, Battery */}
											<Section darkMode={darkMode}>
												<ListItem
													label="General"
													iconClass="gear"
													iconColor="bg-[#8e8e93]"
													darkMode={darkMode}
													onClick={() => handleSelectCategory('general')}
												/>
												<ListItem
													label="Display & Brightness"
													iconClass="sun"
													iconColor="bg-ios-blue"
													value={darkMode ? 'Dark' : 'Light'}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('display')}
												/>
												<ListItem
													label="Wallpaper"
													iconClass="images"
													iconColor="bg-[#30b0c7]"
													value={currentWallpaperLabel}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('wallpaper')}
												/>
												<ListItem
													label="Battery"
													iconClass="battery"
													iconColor="bg-ios-green"
													value={lowPowerMode ? 'Low Power' : undefined}
													darkMode={darkMode}
													onClick={() => handleSelectCategory('battery')}
													isLast
												/>
											</Section>
										</>
									)}
								</div>
							</>
						)}
						</div>
					</div>
				</div>

				{showAbout && (
					<AboutDialog
						aboutRef={aboutRef}
						onClose={() => setShowAbout(false)}
						userName={userName}
						userAvatar={userAvatar}
					/>
				)}
			</div>
		</div>
	);
}
