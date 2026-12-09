'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useNotificationsStore } from '@/stores/notifications';
import { triggerHaptic } from '@/utils/haptic';
import { subscribeFileSystemChanged } from '@/utils/fileSystem';
import { compressImageFile, subscribePhotosChanged } from '@/utils/photoStorage';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { SETTINGS_THEME, Section, ListItem, Toggle } from './SettingsPrimitives';
import { AboutDialog } from './AboutDialog';
import { FocusView, NotificationsView, StorageView } from './SettingsSubViews';
import { AccountPaneView } from './AccountPaneView';
import {
	AboutPaneView,
	AppearanceDesktopExtras,
	BatteryPaneView,
	BluetoothPaneView,
	DisplayPaneView,
	GeneralPaneView,
	WallpaperPaneView,
	WifiPaneView,
} from './SettingsDesktopViews';
import {
	DESKTOP_PANE_TITLES,
	MOBILE_PANE_TITLES,
	WALLPAPERS,
	buildMobileSearchEntries,
	buildSidebarCategories,
	type SettingsPane,
} from './settingsConfig';
import {
	computeStorageBreakdown,
	formatStorageSummary,
	type StorageBreakdown,
} from './storageMetrics';

export default function Settings() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const setDarkMode = useSettingsStore(s => s.setDarkMode);
	const toggleDarkMode = useSettingsStore(s => s.toggleDarkMode);
	const glassTint = useSettingsStore(s => s.glassTint);
	const setGlassTint = useSettingsStore(s => s.setGlassTint);
	const wallpaper = useSettingsStore(s => s.wallpaper);
	const setWallpaper = useSettingsStore(s => s.setWallpaper);
	const notificationsEnabled = useSettingsStore(s => s.notificationsEnabled);
	const userName = useSettingsStore(s => s.userName);
	const userAvatar = useSettingsStore(s => s.userAvatar);
	const passcodeHash = useSettingsStore(s => s.passcodeHash);
	const reopenWindows = useSettingsStore(s => s.reopenWindows);
	const setUserName = useSettingsStore(s => s.setUserName);
	const setUserAvatar = useSettingsStore(s => s.setUserAvatar);
	const setPasscode = useSettingsStore(s => s.setPasscode);
	const setReopenWindows = useSettingsStore(s => s.setReopenWindows);
	const focusMode = useControlCenterStore(s => s.focusMode);
	const activeFocus = useControlCenterStore(s => s.activeFocus);
	const wifi = useControlCenterStore(s => s.wifi);
	const bluetooth = useControlCenterStore(s => s.bluetooth);
	const lowPowerMode = useControlCenterStore(s => s.lowPowerMode);
	const notificationsCount = useNotificationsStore(state => state.notifications.length);

	const [activePane, setActivePane] = useState<SettingsPane>('root');
	const [parentPane, setParentPane] = useState<SettingsPane>('root');
	const [navDir, setNavDir] = useState<'forward' | 'back' | 'none'>('none');
	const [searchQuery, setSearchQuery] = useState('');
	const [sidebarSearch, setSidebarSearch] = useState('');
	const [showAbout, setShowAbout] = useState(false);
	const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'done'>('idle');
	const [settingsError, setSettingsError] = useState<string | null>(null);
	const [settingsRootEl, setSettingsRootEl] = useState<HTMLDivElement | null>(null);
	const [storageBreakdown, setStorageBreakdown] = useState<StorageBreakdown>(() =>
		computeStorageBreakdown()
	);

	const aboutRef = useRef<HTMLDivElement>(null);
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const wallpaperInputRef = useRef<HTMLInputElement>(null);
	useRestoreFocus(showAbout, aboutRef);
	useFocusTrap(showAbout, aboutRef);

	const mountedRef = useRef(true);
	const updateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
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
			if (mountedRef.current) setUpdateState('done');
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
			if (!mountedRef.current) return;
			setWallpaper(compressed);
			refreshStorage();
		} catch (error) {
			if (!mountedRef.current) return;
			setSettingsError(
				error instanceof Error ? error.message : 'Could not apply custom wallpaper.'
			);
		}
	};

	const isCustomWallpaper =
		wallpaper.startsWith('data:image/') || !WALLPAPERS.some(wp => wp.src === wallpaper);
	const currentWallpaperLabel =
		WALLPAPERS.find(wp => wp.src === wallpaper)?.label ??
		(isCustomWallpaper ? 'Custom' : 'Wallpaper');

	const q = searchQuery.trim().toLowerCase();

	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const storageSummary = formatStorageSummary(storageBreakdown);
	const notificationsSummary = notificationsEnabled
		? notificationsCount > 0
			? `${notificationsCount}`
			: 'On'
		: 'Off';
	const focusSummary = focusMode && activeFocus ? activeFocus : 'Off';

	const navStatus = {
		userName,
		darkMode,
		wifi,
		bluetooth,
		lowPowerMode,
		notificationsEnabled,
		notificationsCount,
		notificationsSummary,
		focusMode,
		activeFocus,
		focusSummary,
		currentWallpaperLabel,
		storageSummary,
	};

	const mobileSearchEntries = buildMobileSearchEntries(navStatus);

	const filteredMobileEntries = q
		? mobileSearchEntries.filter(
				entry =>
					entry.label.toLowerCase().includes(q) ||
					entry.subtitle.toLowerCase().includes(q) ||
					entry.keywords.some(kw => kw.includes(q))
			)
		: [];

	const sidebarCategories = buildSidebarCategories(navStatus);

	const sq = sidebarSearch.trim().toLowerCase();
	const filteredSidebarCategories = sidebarCategories.filter(
		cat => !sq || cat.label.toLowerCase().includes(sq) || cat.keywords.some(kw => kw.includes(sq))
	);

	const handleSelectCategory = (id: SettingsPane, from: SettingsPane = 'root') => {
		triggerHaptic('light');
		if (id === 'storage') refreshStorage();
		setNavDir('forward');
		setParentPane(from);
		setActivePane(id);
		if (scrollContainerRef.current) {
			scrollContainerRef.current.scrollTop = 0;
			scrollContainerRef.current.scrollLeft = 0;
		}
	};

	const handleMobileBack = useCallback(() => {
		triggerHaptic('light');
		const target = parentPane;
		setNavDir('back');
		setActivePane(target);
		setParentPane('root');
		if (scrollContainerRef.current) {
			scrollContainerRef.current.scrollTop = 0;
			scrollContainerRef.current.scrollLeft = 0;
		}
	}, [parentPane]);

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: activePane !== 'root',
		onBack: handleMobileBack,
	});

	const paneMotionClass =
		navDir === 'back'
			? 'ios-push-left @xl:animate-none'
			: navDir === 'forward'
				? 'ios-push-right @xl:animate-none'
				: '';

	return (
		<div className="settings-app @container w-full h-full overflow-hidden font-sans select-none">
			<div
				ref={setSettingsRootEl}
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
						darkMode ? 'bg-[#161618] border-white/[0.08]' : 'bg-[#f5f5f7] border-black/[0.08]'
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
							onClick={() => handleSelectCategory('account')}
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
									<img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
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
					{...edgeSwipeBack}
					className={`flex-1 flex flex-col min-w-0 overflow-hidden ${
						darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-[#f5f5f7]'
					}`}
				>
					{/* Mobile iOS Header */}
					{activePane === 'root' ? (
						<div className={`@xl:hidden pt-4 px-5 pb-2 shrink-0 ${theme.bg}`}>
							<div className="md:max-w-2xl md:mx-auto w-full">
								<h1 className="text-ios-large-title mb-3">{MOBILE_PANE_TITLES[activePane]}</h1>

								<div className="flex items-center rounded-full px-3.5 h-[40px] bg-[#767680]/12 dark:bg-[#767680]/24">
									<Search aria-hidden="true" size={16} className="text-[#8e8e93] mr-2 shrink-0" />
									<input
										type="search"
										autoComplete="off"
										placeholder="Search"
										aria-label="Search settings"
										value={searchQuery}
										onChange={e => setSearchQuery(e.target.value)}
										className="flex-1 bg-transparent border-none outline-none text-[17px] placeholder-[#8e8e93] min-w-0 appearance-none [&::-webkit-search-cancel-button]:hidden"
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
						<div className={`@xl:hidden shrink-0 pt-2 pb-1.5 px-3.5 ${theme.bg}`}>
							<div className="md:max-w-2xl md:mx-auto w-full relative flex items-center justify-center h-[42px]">
								<button
									type="button"
									onClick={handleMobileBack}
									className="ios-glass-pill absolute left-0 inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-ios-blue text-[15px] leading-none font-semibold active:scale-95 transition-transform"
								>
									<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} className="-ml-0.5" />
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
									onClick={handleMobileBack}
									aria-label={MOBILE_PANE_TITLES[parentPane]}
									title={`Back to ${MOBILE_PANE_TITLES[parentPane]}`}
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

					{/* Scrollable Content (overflow-x-hidden + touch-pan-y prevents iOS horizontal slide into blank area) */}
					<div
						ref={scrollContainerRef}
						className="flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none touch-pan-y pt-2 @xl:pt-1 @xl:px-6 pb-[max(env(safe-area-inset-bottom),4rem)] @xl:pb-6"
					>
						<div className="@xl:max-w-[680px] @xl:mx-auto w-full overflow-x-hidden">
							{activePane === 'notifications' && (
								<div key="notifications" className={paneMotionClass || 'ios-push-right'}>
									<NotificationsView darkMode={darkMode} />
								</div>
							)}

							{activePane === 'focus' && (
								<div key="focus" className={paneMotionClass || 'ios-push-right'}>
									<FocusView darkMode={darkMode} />
								</div>
							)}

							{activePane === 'storage' && (
								<div key="storage" className={paneMotionClass || 'ios-push-right'}>
									<StorageView
										darkMode={darkMode}
										breakdown={storageBreakdown}
										onRefresh={refreshStorage}
										onStorageError={setSettingsError}
									/>
								</div>
							)}

							{activePane === 'display' && (
								<div key="display" className={paneMotionClass || 'ios-push-right'}>
									<DisplayPaneView
										darkMode={darkMode}
										setDarkMode={setDarkMode}
										glassTint={glassTint}
										setGlassTint={setGlassTint}
									/>
								</div>
							)}

							{activePane === 'general' && (
								<div key="general" className={paneMotionClass || 'ios-push-right'}>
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
								<div key="wallpaper" className={paneMotionClass || 'ios-push-right'}>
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
								<div key="wifi" className={paneMotionClass || 'ios-push-right'}>
									<WifiPaneView darkMode={darkMode} />
								</div>
							)}

							{activePane === 'bluetooth' && (
								<div key="bluetooth" className={paneMotionClass || 'ios-push-right'}>
									<BluetoothPaneView darkMode={darkMode} />
								</div>
							)}

							{activePane === 'battery' && (
								<div key="battery" className={paneMotionClass || 'ios-push-right'}>
									<BatteryPaneView darkMode={darkMode} />
								</div>
							)}

							{activePane === 'account' && (
								<div key="account" className={paneMotionClass || 'ios-push-right'}>
									<AccountPaneView
										darkMode={darkMode}
										userName={userName}
										userAvatar={userAvatar}
										passcodeEnabled={passcodeHash !== null}
										reopenWindows={reopenWindows}
										portalTarget={settingsRootEl}
										onUpdateUserName={setUserName}
										onUpdateUserAvatar={setUserAvatar}
										onSetPasscode={setPasscode}
										onToggleReopenWindows={setReopenWindows}
										onError={setSettingsError}
									/>
								</div>
							)}

							{activePane === 'about' && (
								<div key="about" className={paneMotionClass || 'ios-push-right'}>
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
								<div key="root" className={navDir === 'back' ? 'ios-push-left' : undefined}>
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
													className="w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] md:w-full md:max-w-2xl mx-4 sm:mx-6 md:mx-auto mb-5 flex items-center gap-3.5 px-4 py-3.5 text-left rounded-[20px] bg-white dark:bg-[#1c1c1e] border border-black/[0.04] dark:border-white/[0.06] cursor-pointer active:scale-[0.99] transition-all"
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
														<h2
															className={`text-[19px] font-semibold leading-tight tracking-[-0.02em] truncate ${theme.text}`}
														>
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
								</div>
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
