'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
	AlertCircle,
	AtSign,
	Check,
	KeyRound,
	Lock,
	RefreshCw,
	ShieldCheck,
	User,
} from 'lucide-react';
import { useCloudStore } from '@/stores/cloud';
import { formatIlmiAddress } from '@/utils/ilmiCloud/protocol';
import { triggerHaptic } from '@/utils/haptic';
import { ListItem, Section, SETTINGS_THEME, Toggle } from './SettingsPrimitives';
import { PasscodeModal } from './PasscodeModal';
import { EditHandleSheet, EditNameSheet, RestoreAccountSheet } from './AccountSheets';

const AVATAR_SIZE = 128;

function resizeAvatarToDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		if (!file.type.startsWith('image/')) {
			reject(new Error('Please choose a valid image file for your avatar.'));
			return;
		}
		const reader = new FileReader();
		reader.onerror = () => reject(new Error('Could not read the selected image file.'));
		reader.onload = () => {
			const dataUrl = typeof reader.result === 'string' ? reader.result : '';
			if (!dataUrl) {
				reject(new Error('Selected image file is empty.'));
				return;
			}
			const img = new window.Image();
			img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
			img.onload = () => {
				const side = Math.min(img.naturalWidth, img.naturalHeight);
				if (side <= 0) {
					reject(new Error('Image has invalid dimensions.'));
					return;
				}
				const sx = Math.floor((img.naturalWidth - side) / 2);
				const sy = Math.floor((img.naturalHeight - side) / 2);
				const canvas = document.createElement('canvas');
				canvas.width = AVATAR_SIZE;
				canvas.height = AVATAR_SIZE;
				const ctx = canvas.getContext('2d');
				if (!ctx) {
					reject(new Error('Could not process avatar image in this browser.'));
					return;
				}
				ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
				const webp = canvas.toDataURL('image/webp', 0.82);
				if (webp.startsWith('data:image/webp')) {
					resolve(webp);
					return;
				}
				resolve(canvas.toDataURL('image/jpeg', 0.82));
			};
			img.src = dataUrl;
		};
		reader.readAsDataURL(file);
	});
}

export interface AccountPaneViewProps {
	darkMode: boolean;
	userName: string;
	userAvatar: string;
	passcodeEnabled: boolean;
	reopenWindows: boolean;
	portalTarget?: HTMLElement | null;
	onUpdateUserName: (name: string) => void;
	onUpdateUserAvatar: (avatar: string) => void;
	onSetPasscode: (passcode: string | null) => void;
	onToggleReopenWindows: (reopen: boolean) => void;
	onError?: (msg: string) => void;
}

type ActiveSheet = 'none' | 'name' | 'handle' | 'restore' | 'passcode';

export function AccountPaneView({
	darkMode,
	userName,
	userAvatar,
	passcodeEnabled,
	reopenWindows,
	portalTarget,
	onUpdateUserName,
	onUpdateUserAvatar,
	onSetPasscode,
	onToggleReopenWindows,
	onError,
}: AccountPaneViewProps) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const avatarInputRef = useRef<HTMLInputElement>(null);
	const copyKeyTimerRef = useRef<number | null>(null);
	const statusTimerRef = useRef<number | null>(null);
	const mountedRef = useRef(true);
	const activeSheetRef = useRef<ActiveSheet>('none');
	const avatarReqRef = useRef(0);
	const handleReqRef = useRef(0);
	const restoreReqRef = useRef(0);

	const cloudHandle = useCloudStore(s => s.handle);
	const cloudStatus = useCloudStore(s => s.status);
	const cloudConfigured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const changeHandle = useCloudStore(s => s.changeHandle);
	const syncProfile = useCloudStore(s => s.syncProfile);
	const getRecoveryKey = useCloudStore(s => s.getRecoveryKey);
	const restoreAccount = useCloudStore(s => s.restoreAccount);

	const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
	const [nameDraft, setNameDraft] = useState(userName);
	const [handleDraft, setHandleDraft] = useState(cloudHandle);
	const [savingHandle, setSavingHandle] = useState(false);
	const [sheetFeedback, setSheetFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [pageStatus, setPageStatus] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [copiedKey, setCopiedKey] = useState(false);
	const [restoreKeyDraft, setRestoreKeyDraft] = useState('');
	const [restoringAccount, setRestoringAccount] = useState(false);

	activeSheetRef.current = activeSheet;

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			if (copyKeyTimerRef.current !== null) {
				window.clearTimeout(copyKeyTimerRef.current);
				copyKeyTimerRef.current = null;
			}
			if (statusTimerRef.current !== null) {
				window.clearTimeout(statusTimerRef.current);
				statusTimerRef.current = null;
			}
		};
	}, []);

	useEffect(() => {
		setNameDraft(userName);
	}, [userName]);

	useEffect(() => {
		setHandleDraft(cloudHandle);
	}, [cloudHandle]);

	const flashPageStatus = (text: string, type: 'success' | 'error' = 'success') => {
		setPageStatus({ type, text });
		if (statusTimerRef.current !== null) {
			window.clearTimeout(statusTimerRef.current);
		}
		statusTimerRef.current = window.setTimeout(() => {
			statusTimerRef.current = null;
			if (mountedRef.current) setPageStatus(null);
		}, 3800);
	};

	const closeSheet = () => {
		activeSheetRef.current = 'none';
		setActiveSheet('none');
	};

	const openSheet = (sheet: ActiveSheet) => {
		setSheetFeedback(null);
		if (sheet === 'name') setNameDraft(userName);
		if (sheet === 'handle') setHandleDraft(cloudHandle);
		if (sheet === 'restore') setRestoreKeyDraft('');
		activeSheetRef.current = sheet;
		setActiveSheet(sheet);
	};

	const handleSaveName = (e: React.FormEvent) => {
		e.preventDefault();
		triggerHaptic('light');
		const cleaned = nameDraft.trim() || 'User';
		onUpdateUserName(cleaned);
		setNameDraft(cleaned);
		void syncProfile(cleaned, userAvatar);
		closeSheet();
		flashPageStatus(`Name updated to ${cleaned}.`);
	};

	const handleAvatarPick = async (file: File) => {
		const reqId = ++avatarReqRef.current;
		try {
			const resized = await resizeAvatarToDataUrl(file);
			if (!mountedRef.current || avatarReqRef.current !== reqId) return;
			onUpdateUserAvatar(resized);
			void syncProfile(userName, resized);
			triggerHaptic('light');
		} catch (error) {
			if (!mountedRef.current || avatarReqRef.current !== reqId) return;
			const msg = error instanceof Error ? error.message : 'Could not update avatar.';
			onError?.(msg);
		}
	};

	const handleSaveCloudHandle = async (e: React.FormEvent) => {
		e.preventDefault();
		if (savingHandle) return;
		const reqId = ++handleReqRef.current;
		setSheetFeedback(null);
		setSavingHandle(true);
		try {
			const res = await changeHandle(handleDraft);
			if (
				!mountedRef.current ||
				activeSheetRef.current !== 'handle' ||
				handleReqRef.current !== reqId
			) {
				return;
			}
			if (!res.ok) {
				setSheetFeedback({ type: 'error', text: res.error ?? 'Could not update handle.' });
				return;
			}
			triggerHaptic('light');
			const updated = useCloudStore.getState().handle;
			setHandleDraft(updated);
			closeSheet();
			flashPageStatus(`Address set to ${formatIlmiAddress(updated)}.`);
		} catch (error) {
			if (
				!mountedRef.current ||
				activeSheetRef.current !== 'handle' ||
				handleReqRef.current !== reqId
			) {
				return;
			}
			const msg = error instanceof Error ? error.message : 'Could not update handle.';
			setSheetFeedback({ type: 'error', text: msg });
		} finally {
			if (mountedRef.current && handleReqRef.current === reqId) setSavingHandle(false);
		}
	};

	const handleCopySyncKey = async () => {
		const key = getRecoveryKey();
		if (!key) return;
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			onError?.('Clipboard is unavailable in this browser context.');
			return;
		}
		try {
			await navigator.clipboard.writeText(key);
		} catch {
			if (mountedRef.current) {
				onError?.('Could not copy sync key to clipboard.');
			}
			return;
		}
		if (!mountedRef.current) return;
		triggerHaptic('light');
		setCopiedKey(true);
		if (copyKeyTimerRef.current !== null) {
			window.clearTimeout(copyKeyTimerRef.current);
		}
		copyKeyTimerRef.current = window.setTimeout(() => {
			copyKeyTimerRef.current = null;
			if (mountedRef.current) setCopiedKey(false);
		}, 2200);
	};

	const handleRestoreAccount = async (e: React.FormEvent) => {
		e.preventDefault();
		if (restoringAccount || !restoreKeyDraft.trim()) return;
		const reqId = ++restoreReqRef.current;
		setSheetFeedback(null);
		setRestoringAccount(true);
		try {
			const res = await restoreAccount(restoreKeyDraft);
			if (
				!mountedRef.current ||
				activeSheetRef.current !== 'restore' ||
				restoreReqRef.current !== reqId
			) {
				return;
			}
			if (!res.ok || !res.handle) {
				setSheetFeedback({
					type: 'error',
					text: res.error ?? 'Could not restore account.',
				});
				return;
			}
			triggerHaptic('medium');
			setRestoreKeyDraft('');
			setHandleDraft(res.handle);
			closeSheet();
			flashPageStatus(
				`Restored ${formatIlmiAddress(res.handle)} — contacts, messages, and mail synced.`
			);
		} catch (error) {
			if (
				!mountedRef.current ||
				activeSheetRef.current !== 'restore' ||
				restoreReqRef.current !== reqId
			) {
				return;
			}
			const msg = error instanceof Error ? error.message : 'Could not restore account.';
			setSheetFeedback({ type: 'error', text: msg });
		} finally {
			if (mountedRef.current && restoreReqRef.current === reqId) setRestoringAccount(false);
		}
	};

	const handleCompletePasscode = (pin: string) => {
		const wasEnabled = passcodeEnabled;
		onSetPasscode(pin);
		flashPageStatus(wasEnabled ? 'Lock screen passcode updated.' : 'Lock screen passcode enabled.');
	};

	const handleRemovePasscode = () => {
		try {
			onSetPasscode(null);
			triggerHaptic('light');
			flashPageStatus('Lock screen passcode removed.');
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not remove passcode.';
			onError?.(msg);
		}
	};

	const displayName = userName.trim() || 'User';
	const initial = displayName.charAt(0).toUpperCase() || 'U';
	const formattedAddress = cloudHandle ? formatIlmiAddress(cloudHandle) : 'Generating…';

	return (
		<>
			<input
				ref={avatarInputRef}
				type="file"
				accept="image/*"
				aria-label="Upload profile avatar"
				className="hidden"
				onChange={e => {
					const file = e.target.files?.[0];
					if (file) void handleAvatarPick(file);
					e.target.value = '';
				}}
			/>

			{/* Centered Apple Account Hero */}
			<div className="flex flex-col items-center text-center pt-3 pb-6 px-5">
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						avatarInputRef.current?.click();
					}}
					aria-label="Edit profile photo"
					className="group relative w-[88px] h-[88px] rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-[34px] font-semibold shadow-md active:scale-[0.96] transition-transform"
				>
					{userAvatar ? (
						// eslint-disable-next-line @next/next/no-img-element
						<img src={userAvatar} alt={displayName} className="w-full h-full object-cover" />
					) : (
						<span>{initial}</span>
					)}
					<span className="absolute inset-x-0 bottom-0 h-[24px] bg-black/55 backdrop-blur-xs flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-white/95">
						Edit
					</span>
				</button>

				<h2 className={`mt-3 text-[22px] font-bold tracking-[-0.02em] leading-tight ${theme.text}`}>
					{displayName}
				</h2>
				<div className="mt-1 flex items-center justify-center gap-1.5 text-[13px] text-[#8e8e93]">
					<span className="truncate max-w-[240px]">{formattedAddress}</span>
					{cloudConfigured && (
						<span
							className={`inline-flex items-center gap-1 text-[11px] font-medium ${
								cloudStatus === 'connected'
									? 'text-emerald-600 dark:text-emerald-400'
									: 'text-amber-600 dark:text-amber-400'
							}`}
						>
							<span
								aria-hidden="true"
								className={`w-1.5 h-1.5 rounded-full ${
									cloudStatus === 'connected' ? 'bg-ios-green' : 'bg-ios-orange'
								}`}
							/>
							<span>{cloudStatus === 'connected' ? 'Live' : 'Connecting'}</span>
						</span>
					)}
				</div>

				{userAvatar && (
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onUpdateUserAvatar('');
							void syncProfile(userName, '');
						}}
						className="mt-1.5 text-[12px] font-medium text-ios-red active:opacity-60 transition-opacity"
					>
						Remove Photo
					</button>
				)}
			</div>

			{/* Inline Status Confirmation */}
			{pageStatus && (
				<div className="mb-4 mx-4 sm:mx-6 md:max-w-2xl md:mx-auto @xl:mx-0 @xl:max-w-none">
					<p
						role={pageStatus.type === 'error' ? 'alert' : 'status'}
						className={`px-3.5 py-2.5 rounded-[14px] text-[13px] font-medium flex items-center gap-2 ${
							pageStatus.type === 'error'
								? 'bg-red-500/12 text-ios-red'
								: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
						}`}
					>
						{pageStatus.type === 'error' ? (
							<AlertCircle aria-hidden="true" size={14} className="shrink-0" />
						) : (
							<Check aria-hidden="true" size={14} className="shrink-0" />
						)}
						<span>{pageStatus.text}</span>
					</p>
				</div>
			)}

			{/* Personal Information & Cloud Handle */}
			<Section title="Personal Information" darkMode={darkMode}>
				<ListItem
					label="Name"
					value={displayName}
					icon={<User aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />}
					iconColor="bg-ios-blue"
					darkMode={darkMode}
					onClick={() => openSheet('name')}
				/>
				<ListItem
					label="iLmi Cloud Address"
					value={formattedAddress}
					icon={<AtSign aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />}
					iconColor="bg-ios-indigo"
					darkMode={darkMode}
					onClick={() => openSheet('handle')}
					isLast
				/>
			</Section>

			{/* Sign-In & Security (Passcode Sheet with Numpad) */}
			<Section
				title="Sign-In & Security"
				footer={
					passcodeEnabled
						? '4-Digit Passcode Active · Required to unlock the macOS and iOS lock screen.'
						: 'Require a 4-digit PIN to unlock the macOS and iOS lock screen.'
				}
				darkMode={darkMode}
			>
				<ListItem
					label={passcodeEnabled ? 'Change Passcode' : 'Set Passcode'}
					value={passcodeEnabled ? 'On' : 'Off'}
					icon={
						passcodeEnabled ? (
							<ShieldCheck aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />
						) : (
							<Lock aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />
						)
					}
					iconColor={passcodeEnabled ? 'bg-ios-green' : 'bg-[#8e8e93]'}
					darkMode={darkMode}
					onClick={() => openSheet('passcode')}
					isLast={!passcodeEnabled}
				/>
				{passcodeEnabled && (
					<>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								window.dispatchEvent(new CustomEvent('ilmi:lock-screen'));
							}}
							className={`w-full flex items-center justify-between px-4 py-3 text-[15px] @xl:text-[13px] font-medium text-ios-blue text-left transition-colors active:bg-black/5 dark:active:bg-white/5 border-b ${theme.separator}`}
						>
							<span>Lock Screen Now</span>
						</button>
						<button
							type="button"
							onClick={handleRemovePasscode}
							className="w-full flex items-center justify-between px-4 py-3 text-[15px] @xl:text-[13px] font-medium text-ios-red text-left transition-colors active:bg-black/5 dark:active:bg-white/5"
						>
							<span>Turn Passcode Off</span>
						</button>
					</>
				)}
			</Section>

			{/* Cross-Device Sync */}
			<Section
				title="iLmi Cloud Sync"
				footer={
					cloudConfigured
						? `Keep your Sync Key private. ${onlinePeers.length} peer${onlinePeers.length === 1 ? '' : 's'} currently online on the live relay.`
						: 'Keep your Sync Key private. Paste it on another device to restore your handle, contacts, messages, and mail.'
				}
				darkMode={darkMode}
			>
				<ListItem
					label="Copy Sync Key"
					value={copiedKey ? 'Copied' : undefined}
					icon={<KeyRound aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />}
					iconColor="bg-ios-orange"
					hasArrow={false}
					darkMode={darkMode}
					onClick={() => void handleCopySyncKey()}
				/>
				<ListItem
					label="Restore From Another Device"
					icon={<RefreshCw aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />}
					iconColor="bg-[#30b0c7]"
					darkMode={darkMode}
					onClick={() => openSheet('restore')}
					isLast
				/>
			</Section>

			{/* Desktop-only Session Setting */}
			<div className="hidden @xl:block">
				<Section title="Session" darkMode={darkMode}>
					<ListItem
						label="Reopen Windows on Login"
						subtitle="Restore open desktop windows automatically when starting a new session."
						iconClass="gear"
						iconColor="bg-ios-blue"
						hasArrow={false}
						darkMode={darkMode}
						isLast
					>
						<Toggle
							checked={reopenWindows}
							onChange={onToggleReopenWindows}
							darkMode={darkMode}
							label="Reopen Windows on Login"
						/>
					</ListItem>
				</Section>
			</div>

			{/* Layered Modal Sheets */}
			{activeSheet === 'name' && (
				<EditNameSheet
					open
					darkMode={darkMode}
					portalTarget={portalTarget}
					value={nameDraft}
					onChange={setNameDraft}
					onClose={closeSheet}
					onSubmit={handleSaveName}
				/>
			)}

			{activeSheet === 'handle' && (
				<EditHandleSheet
					open
					darkMode={darkMode}
					portalTarget={portalTarget}
					value={handleDraft}
					saving={savingHandle}
					cloudConfigured={cloudConfigured}
					cloudStatus={cloudStatus}
					onlinePeersCount={onlinePeers.length}
					feedback={sheetFeedback}
					onChange={setHandleDraft}
					onClose={closeSheet}
					onSubmit={e => void handleSaveCloudHandle(e)}
				/>
			)}

			{activeSheet === 'restore' && (
				<RestoreAccountSheet
					open
					darkMode={darkMode}
					portalTarget={portalTarget}
					value={restoreKeyDraft}
					restoring={restoringAccount}
					feedback={sheetFeedback}
					onChange={setRestoreKeyDraft}
					onClose={closeSheet}
					onSubmit={e => void handleRestoreAccount(e)}
				/>
			)}

			{activeSheet === 'passcode' && (
				<PasscodeModal
					open
					darkMode={darkMode}
					passcodeEnabled={passcodeEnabled}
					portalTarget={portalTarget}
					onClose={closeSheet}
					onComplete={handleCompletePasscode}
				/>
			)}
		</>
	);
}
