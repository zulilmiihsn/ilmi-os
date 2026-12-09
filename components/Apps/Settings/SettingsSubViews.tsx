'use client';

import React, { useRef, useState } from 'react';
import {
	AlertTriangle,
	BedDouble,
	Bell,
	Briefcase,
	CheckCircle2,
	Download,
	Moon,
	RefreshCw,
	RotateCcw,
	Trash2,
	Upload,
	User,
	X,
} from 'lucide-react';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useNotificationsStore } from '@/stores/notifications';
import { useSettingsStore } from '@/stores/settings';
import { formatFileSize } from '@/utils/fileSystem';
import { savePhotos } from '@/utils/photoStorage';
import { triggerHaptic } from '@/utils/haptic';
import {
	exportOsBackup,
	factoryResetOs,
	formatBackupFilename,
	importOsBackup,
} from '@/utils/osBackup';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { ListItem, Section, SETTINGS_THEME, Toggle } from './SettingsPrimitives';
import type { StorageBreakdown } from './storageMetrics';

export type FocusProfile = 'Do Not Disturb' | 'Work' | 'Personal' | 'Sleep';

const FOCUS_PROFILES: {
	id: FocusProfile;
	description: string;
	iconColor: string;
	icon: React.ReactNode;
}[] = [
	{
		id: 'Do Not Disturb',
		description: 'Silence alerts and notifications while active.',
		iconColor: 'bg-ios-indigo',
		icon: <Moon aria-hidden="true" size={14} />,
	},
	{
		id: 'Work',
		description: 'Keep focus on coding, mail, and calendar events.',
		iconColor: 'bg-ios-blue',
		icon: <Briefcase aria-hidden="true" size={14} />,
	},
	{
		id: 'Personal',
		description: 'Only allow personal messages and reminders.',
		iconColor: 'bg-ios-green',
		icon: <User aria-hidden="true" size={14} />,
	},
	{
		id: 'Sleep',
		description: 'Minimize distractions for rest.',
		iconColor: 'bg-[#30b0c7]',
		icon: <BedDouble aria-hidden="true" size={14} />,
	},
];

export function NotificationsView({ darkMode }: { darkMode: boolean }) {
	const notificationsEnabled = useSettingsStore(s => s.notificationsEnabled);
	const setNotificationsEnabled = useSettingsStore(s => s.setNotificationsEnabled);
	const notifications = useNotificationsStore(s => s.notifications);
	const dismissNotification = useNotificationsStore(s => s.dismissNotification);
	const clearAllNotifications = useNotificationsStore(s => s.clearAllNotifications);
	const addNotification = useNotificationsStore(s => s.addNotification);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;

	const sendTestNotification = () => {
		triggerHaptic('light');
		addNotification({
			appId: 'settings',
			appName: 'Settings',
			appIcon: '/media/Settings.webp',
			title: 'Test Notification',
			message: 'Notifications are active and synced with Notification Center.',
			time: 'now',
			unread: true,
		});
	};

	return (
		<>
			<Section title="Delivery" darkMode={darkMode}>
				<ListItem
					label="Allow Notifications"
					iconClass="bell"
					iconColor="bg-ios-red"
					hasArrow={false}
					darkMode={darkMode}
					isLast
				>
					<Toggle
						checked={notificationsEnabled}
						onChange={setNotificationsEnabled}
						darkMode={darkMode}
						label="Allow Notifications"
					/>
				</ListItem>
			</Section>

			<Section title={`Recent (${notifications.length})`} darkMode={darkMode}>
				<div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-black/5 dark:border-white/10">
					<button
						type="button"
						onClick={sendTestNotification}
						disabled={!notificationsEnabled}
						className="px-3 py-1.5 rounded-full bg-ios-blue text-white text-xs font-medium disabled:opacity-40 active:scale-[0.98] transition-all"
					>
						Send Test Notification
					</button>
					{notifications.length > 0 && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								clearAllNotifications();
							}}
							className="text-xs font-medium text-ios-red hover:underline active:opacity-70"
						>
							Clear All
						</button>
					)}
				</div>

				{notifications.length === 0 ? (
					<div className="px-4 py-8 text-center">
						<Bell
							aria-hidden="true"
							className="w-6 h-6 mx-auto mb-2 text-gray-500 dark:text-gray-400"
						/>
						<p className="text-xs text-gray-500 dark:text-gray-400">No pending notifications.</p>
					</div>
				) : (
					<ul className="divide-y divide-black/5 dark:divide-white/10">
						{notifications.map(item => (
							<li key={item.id} className="px-4 py-3 flex items-start justify-between gap-3">
								<div className="min-w-0">
									<div className="flex items-center gap-2">
										<span className={`text-sm font-medium truncate ${theme.text}`}>
											{item.title}
										</span>
										<span className="text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
											{item.time}
										</span>
									</div>
									<p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
										{item.message}
									</p>
								</div>
								<button
									type="button"
									onClick={() => dismissNotification(item.id)}
									aria-label={`Dismiss ${item.title}`}
									className="p-1 rounded-full text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
								>
									<X aria-hidden="true" size={14} />
								</button>
							</li>
						))}
					</ul>
				)}
			</Section>
		</>
	);
}

export function FocusView({ darkMode }: { darkMode: boolean }) {
	const focusMode = useControlCenterStore(s => s.focusMode);
	const activeFocus = useControlCenterStore(s => s.activeFocus);
	const setActiveFocus = useControlCenterStore(s => s.setActiveFocus);

	return (
		<>
			<Section title="Active Focus" darkMode={darkMode}>
				{FOCUS_PROFILES.map((profile, idx) => {
					const isOn = focusMode && activeFocus === profile.id;
					return (
						<ListItem
							key={profile.id}
							label={profile.id}
							subtitle={profile.description}
							icon={profile.icon}
							iconColor={profile.iconColor}
							hasArrow={false}
							darkMode={darkMode}
							isLast={idx === FOCUS_PROFILES.length - 1}
						>
							<Toggle
								checked={isOn}
								onChange={checked => setActiveFocus(checked ? profile.id : null)}
								darkMode={darkMode}
								label={profile.id}
							/>
						</ListItem>
					);
				})}
			</Section>
			<p className="px-8 md:max-w-2xl md:mx-auto @xl:px-1 @xl:max-w-none text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
				{focusMode && activeFocus
					? `${activeFocus} is currently enabled and synced with Control Center.`
					: 'Choose a Focus profile to silence distractions. Syncs live with Control Center.'}
			</p>
		</>
	);
}

const STORAGE_CATEGORY_ICONS: Record<string, string> = {
	files: 'folder',
	photos: 'images',
	notes: 'sticky-note',
	other: 'server',
};

export function StorageView({
	darkMode,
	breakdown,
	onRefresh,
	onStorageError,
}: {
	darkMode: boolean;
	breakdown: StorageBreakdown;
	onRefresh: () => void;
	onStorageError: (msg: string) => void;
}) {
	const [confirmClearPhotos, setConfirmClearPhotos] = useState(false);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const usedPct = Math.min(100, (breakdown.totalBytes / breakdown.budgetBytes) * 100);
	const photoCategory = breakdown.categories.find(c => c.id === 'photos');

	const handleClearPhotos = () => {
		const res = savePhotos([]);
		if (!res.ok) {
			onStorageError(res.message);
			return;
		}
		setConfirmClearPhotos(false);
		onRefresh();
	};

	const openApp = (appId: string) => {
		triggerHaptic('light');
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
	};

	return (
		<>
			<Section title="Browser Storage" darkMode={darkMode}>
				<div className="p-4">
					<div className="flex items-baseline justify-between mb-2">
						<span className={`text-sm font-semibold ${theme.text}`}>iLmi Local Storage</span>
						<span className="text-xs text-gray-500 dark:text-gray-400">
							{formatFileSize(breakdown.totalBytes)} of {formatFileSize(breakdown.budgetBytes)} Used
						</span>
					</div>

					{/* Apple-style segmented usage bar */}
					<div
						className="w-full h-3 rounded-full overflow-hidden flex bg-black/5 dark:bg-white/10"
						aria-label={`Storage usage ${usedPct.toFixed(1)} percent`}
					>
						{breakdown.categories.map(cat => {
							if (cat.bytes <= 0) return null;
							const widthPct = Math.max(2, (cat.bytes / breakdown.budgetBytes) * 100);
							return (
								<div
									key={cat.id}
									className={`${cat.colorClass} h-full transition-all duration-300`}
									style={{ width: `${widthPct}%` }}
									title={`${cat.label}: ${formatFileSize(cat.bytes)}`}
								/>
							);
						})}
					</div>

					{/* Legend */}
					<div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
						{breakdown.categories.map(cat => (
							<div
								key={cat.id}
								className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400"
							>
								<span className={`w-2 h-2 rounded-full ${cat.colorClass}`} />
								<span>{cat.label}</span>
							</div>
						))}
					</div>
				</div>
			</Section>

			<Section title="Apps & Data" darkMode={darkMode}>
				{breakdown.categories.map((cat, idx) => (
					<ListItem
						key={cat.id}
						label={cat.label}
						value={`${cat.itemCount} · ${formatFileSize(cat.bytes)}`}
						iconColor={cat.colorClass}
						iconClass={STORAGE_CATEGORY_ICONS[cat.id] ?? 'server'}
						hasArrow={Boolean(cat.appId)}
						darkMode={darkMode}
						isLast={idx === breakdown.categories.length - 1}
						onClick={cat.appId ? () => openApp(cat.appId as string) : undefined}
					/>
				))}
			</Section>

			{photoCategory && photoCategory.itemCount > 0 && (
				<Section title="Manage Media" darkMode={darkMode}>
					<div className="px-4 py-3 flex items-center justify-between gap-3">
						<div className="min-w-0">
							<p className={`text-sm font-medium ${theme.text}`}>
								Saved Camera &amp; Gallery Photos
							</p>
							<p className="text-xs text-gray-500 dark:text-gray-400">
								{photoCategory.itemCount} photo(s) using {formatFileSize(photoCategory.bytes)}
							</p>
						</div>
						{confirmClearPhotos ? (
							<div className="flex items-center gap-2 shrink-0">
								<button
									type="button"
									onClick={() => setConfirmClearPhotos(false)}
									className="px-2.5 py-1 rounded-lg text-xs text-gray-500 hover:bg-black/5 dark:hover:bg-white/10"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={handleClearPhotos}
									className="px-2.5 py-1 rounded-lg text-xs font-medium bg-ios-red text-white active:scale-95"
								>
									Confirm Clear
								</button>
							</div>
						) : (
							<button
								type="button"
								onClick={() => setConfirmClearPhotos(true)}
								className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 active:scale-95 shrink-0"
							>
								<Trash2 aria-hidden="true" size={12} />
								<span>Clear Photos</span>
							</button>
						)}
					</div>
				</Section>
			)}

			<TimeMachineResetSection
				darkMode={darkMode}
				onRefresh={onRefresh}
				onStorageError={onStorageError}
			/>
		</>
	);
}

export function TimeMachineResetSection({
	darkMode,
	onRefresh,
	onStorageError,
}: {
	darkMode: boolean;
	onRefresh?: () => void;
	onStorageError?: (msg: string) => void;
}) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const restoreInputRef = useRef<HTMLInputElement>(null);
	const eraseDialogRef = useRef<HTMLDivElement>(null);

	const [statusMessage, setStatusMessage] = useState<{
		type: 'success' | 'error';
		text: string;
		needsReload?: boolean;
	} | null>(null);
	const [showEraseConfirm, setShowEraseConfirm] = useState(false);
	const erasePresence = useAnimatedPresence(showEraseConfirm, 180);

	useRestoreFocus(showEraseConfirm, eraseDialogRef);
	useFocusTrap(showEraseConfirm, eraseDialogRef);

	const handleExportBackup = () => {
		triggerHaptic('light');
		const payload = exportOsBackup();
		const keyCount = Object.keys(payload.keys).length;
		try {
			const blob = new Blob([JSON.stringify(payload, null, 2)], {
				type: 'application/json',
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = formatBackupFilename();
			document.body.appendChild(link);
			link.click();
			link.remove();
			URL.revokeObjectURL(url);
			setStatusMessage({
				type: 'success',
				text: `Backup exported (${keyCount} stored ${keyCount === 1 ? 'entry' : 'entries'}).`,
			});
		} catch {
			const msg = 'Could not download backup file.';
			setStatusMessage({ type: 'error', text: msg });
			onStorageError?.(msg);
		}
	};

	const handleRestoreFile = async (file: File) => {
		try {
			const text = await file.text();
			const result = importOsBackup(text);
			if (!result.ok) {
				setStatusMessage({ type: 'error', text: result.error });
				onStorageError?.(result.error);
				return;
			}
			onRefresh?.();
			setStatusMessage({
				type: 'success',
				text: `Restored ${result.restoredCount} ${result.restoredCount === 1 ? 'entry' : 'entries'} from backup. Reload to apply all changes.`,
				needsReload: true,
			});
		} catch {
			const msg = 'Could not read the selected backup file.';
			setStatusMessage({ type: 'error', text: msg });
			onStorageError?.(msg);
		}
	};

	const handleConfirmFactoryReset = () => {
		triggerHaptic('medium');
		const ok = factoryResetOs();
		if (!ok) {
			const msg = 'Could not erase browser storage in this session.';
			setStatusMessage({ type: 'error', text: msg });
			onStorageError?.(msg);
			setShowEraseConfirm(false);
			return;
		}
		window.location.reload();
	};

	return (
		<>
			<Section title="Time Machine & Reset" darkMode={darkMode}>
				<input
					ref={restoreInputRef}
					type="file"
					accept=".json,application/json"
					aria-label="Restore backup JSON file"
					className="hidden"
					onChange={e => {
						const file = e.target.files?.[0];
						if (file) void handleRestoreFile(file);
						e.target.value = '';
					}}
				/>

				<div className="p-4 space-y-3">
					<div>
						<p className={`text-[13px] font-medium ${theme.text}`}>Back Up or Restore iLmi OS</p>
						<p className={`text-[11px] ${theme.textSecondary} mt-0.5 leading-relaxed`}>
							Export your settings, files, notes, photos, and app data to JSON, restore from an
							earlier backup, or erase everything back to factory defaults.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={handleExportBackup}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all"
						>
							<Download aria-hidden="true" size={13} />
							<span>Export Backup</span>
						</button>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								restoreInputRef.current?.click();
							}}
							className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border active:scale-[0.98] transition-all ${
								darkMode
									? 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
									: 'bg-black/[0.04] hover:bg-black/[0.08] border-black/10 text-black'
							}`}
						>
							<Upload aria-hidden="true" size={13} />
							<span>Restore Backup</span>
						</button>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								setShowEraseConfirm(true);
							}}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 active:scale-[0.98] transition-all"
						>
							<RotateCcw aria-hidden="true" size={13} />
							<span>Erase All Content &amp; Settings</span>
						</button>
					</div>

					{statusMessage && (
						<div
							role={statusMessage.type === 'error' ? 'alert' : 'status'}
							className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs border ${
								statusMessage.type === 'error'
									? 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-400'
									: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
							}`}
						>
							<div className="flex items-center gap-2 min-w-0">
								{statusMessage.type === 'error' ? (
									<AlertTriangle aria-hidden="true" size={14} className="shrink-0" />
								) : (
									<CheckCircle2 aria-hidden="true" size={14} className="shrink-0" />
								)}
								<span>{statusMessage.text}</span>
							</div>
							{statusMessage.needsReload && (
								<button
									type="button"
									onClick={() => window.location.reload()}
									className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 active:scale-[0.98] shrink-0"
								>
									<RefreshCw aria-hidden="true" size={11} />
									<span>Reload Now</span>
								</button>
							)}
						</div>
					)}
				</div>
			</Section>

			{erasePresence.mounted && (
				<div
					className={`${
						erasePresence.exiting
							? 'motion-smooth-fade-out pointer-events-none'
							: 'motion-smooth-fade'
					} absolute inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4`}
					onClick={() => setShowEraseConfirm(false)}
				>
					<div
						ref={eraseDialogRef}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="erase-all-dialog-title"
						aria-describedby="erase-all-dialog-desc"
						onKeyDown={e => {
							if (e.key === 'Escape') setShowEraseConfirm(false);
						}}
						onClick={e => e.stopPropagation()}
						className={`${
							erasePresence.exiting ? 'motion-alert-exit' : 'motion-alert-enter'
						} w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#1c1c1e] text-black dark:text-white border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden`}
					>
						<div className="px-5 py-5 text-center">
							<div className="w-10 h-10 rounded-full bg-red-500/15 text-ios-red flex items-center justify-center mx-auto mb-3">
								<AlertTriangle aria-hidden="true" size={20} />
							</div>
							<h3 id="erase-all-dialog-title" className="text-[15px] font-bold">
								Erase All Content &amp; Settings?
							</h3>
							<p
								id="erase-all-dialog-desc"
								className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed"
							>
								This clears all saved iLmi files, notes, photos, preferences, and passcode data in
								this browser. Export a backup first if you want to keep a copy.
							</p>
						</div>
						<div className="grid grid-cols-2 border-t border-black/10 dark:border-white/10">
							<button
								type="button"
								autoFocus
								onClick={() => setShowEraseConfirm(false)}
								className="py-3 text-sm font-medium text-ios-blue border-r border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.98] transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleConfirmFactoryReset}
								className="py-3 text-sm font-semibold text-ios-red hover:bg-red-500/10 active:scale-[0.98] transition-colors"
							>
								Erase &amp; Reload
							</button>
						</div>
					</div>
				</div>
			)}
		</>
	);
}
