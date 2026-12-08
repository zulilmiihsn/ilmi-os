'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Copy, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { useCloudStore } from '@/stores/cloud';
import { formatIlmiAddress } from '@/utils/ilmiCloud/protocol';
import { triggerHaptic } from '@/utils/haptic';
import { ListItem, Section, SETTINGS_THEME, Toggle } from './SettingsPrimitives';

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
	onUpdateUserName: (name: string) => void;
	onUpdateUserAvatar: (avatar: string) => void;
	onSetPasscode: (passcode: string | null) => void;
	onToggleReopenWindows: (reopen: boolean) => void;
	onError?: (msg: string) => void;
}

export function AccountPaneView({
	darkMode,
	userName,
	userAvatar,
	passcodeEnabled,
	reopenWindows,
	onUpdateUserName,
	onUpdateUserAvatar,
	onSetPasscode,
	onToggleReopenWindows,
	onError,
}: AccountPaneViewProps) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const avatarInputRef = useRef<HTMLInputElement>(null);
	const copyKeyTimerRef = useRef<number | null>(null);
	const nameSavedTimerRef = useRef<number | null>(null);
	const mountedRef = useRef(true);

	const [nameDraft, setNameDraft] = useState(userName);
	const [nameSaved, setNameSaved] = useState(false);
	const cloudHandle = useCloudStore(s => s.handle);
	const cloudStatus = useCloudStore(s => s.status);
	const cloudConfigured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const changeHandle = useCloudStore(s => s.changeHandle);
	const syncProfile = useCloudStore(s => s.syncProfile);
	const getRecoveryKey = useCloudStore(s => s.getRecoveryKey);
	const restoreAccount = useCloudStore(s => s.restoreAccount);
	const [handleDraft, setHandleDraft] = useState(cloudHandle);
	const [savingHandle, setSavingHandle] = useState(false);
	const [handleFeedback, setHandleFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [copiedKey, setCopiedKey] = useState(false);
	const [restoreKeyDraft, setRestoreKeyDraft] = useState('');
	const [restoringAccount, setRestoringAccount] = useState(false);
	const [restoreFeedback, setRestoreFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [passcodeDraft, setPasscodeDraft] = useState('');
	const [passcodeConfirm, setPasscodeConfirm] = useState('');
	const [passcodeFeedback, setPasscodeFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [savingPasscode, setSavingPasscode] = useState(false);

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			if (copyKeyTimerRef.current !== null) {
				window.clearTimeout(copyKeyTimerRef.current);
				copyKeyTimerRef.current = null;
			}
			if (nameSavedTimerRef.current !== null) {
				window.clearTimeout(nameSavedTimerRef.current);
				nameSavedTimerRef.current = null;
			}
		};
	}, []);

	useEffect(() => {
		setNameDraft(userName);
	}, [userName]);

	useEffect(() => {
		setHandleDraft(cloudHandle);
	}, [cloudHandle]);

	const handleSaveCloudHandle = async (e: React.FormEvent) => {
		e.preventDefault();
		if (savingHandle) return;
		setHandleFeedback(null);
		setSavingHandle(true);
		try {
			const res = await changeHandle(handleDraft);
			if (!res.ok) {
				setHandleFeedback({ type: 'error', text: res.error ?? 'Could not update handle.' });
				return;
			}
			triggerHaptic('light');
			const updated = useCloudStore.getState().handle;
			setHandleDraft(updated);
			setHandleFeedback({
				type: 'success',
				text: `Address set to ${formatIlmiAddress(updated)}.`,
			});
		} finally {
			setSavingHandle(false);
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
			setCopiedKey(false);
		}, 2200);
	};

	const handleRestoreAccount = async (e: React.FormEvent) => {
		e.preventDefault();
		if (restoringAccount || !restoreKeyDraft.trim()) return;
		setRestoreFeedback(null);
		setRestoringAccount(true);
		try {
			const res = await restoreAccount(restoreKeyDraft);
			if (!res.ok || !res.handle) {
				setRestoreFeedback({
					type: 'error',
					text: res.error ?? 'Could not restore account.',
				});
				return;
			}
			triggerHaptic('medium');
			setRestoreKeyDraft('');
			setHandleDraft(res.handle);
			setRestoreFeedback({
				type: 'success',
				text: `Restored ${formatIlmiAddress(res.handle)} — contacts, messages, and mail synced.`,
			});
		} finally {
			setRestoringAccount(false);
		}
	};

	const displayName = userName.trim() || 'User';
	const initial = displayName.charAt(0).toUpperCase() || 'U';

	const handleSaveName = (e: React.FormEvent) => {
		e.preventDefault();
		triggerHaptic('light');
		const cleaned = nameDraft.trim() || 'User';
		onUpdateUserName(cleaned);
		setNameDraft(cleaned);
		setNameSaved(true);
		void syncProfile(cleaned, userAvatar);
		if (nameSavedTimerRef.current !== null) {
			window.clearTimeout(nameSavedTimerRef.current);
		}
		nameSavedTimerRef.current = window.setTimeout(() => {
			nameSavedTimerRef.current = null;
			setNameSaved(false);
		}, 1800);
	};

	const handleAvatarPick = async (file: File) => {
		try {
			const resized = await resizeAvatarToDataUrl(file);
			onUpdateUserAvatar(resized);
			void syncProfile(userName, resized);
			triggerHaptic('light');
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not update avatar.';
			onError?.(msg);
		}
	};

	const handlePasscodeSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setPasscodeFeedback(null);
		if (!/^\d{4}$/.test(passcodeDraft)) {
			setPasscodeFeedback({ type: 'error', text: 'Passcode must be exactly 4 digits.' });
			return;
		}
		if (passcodeDraft !== passcodeConfirm) {
			setPasscodeFeedback({ type: 'error', text: 'Passcodes do not match.' });
			return;
		}
		setSavingPasscode(true);
		try {
			await onSetPasscode(passcodeDraft);
			triggerHaptic('medium');
			setPasscodeDraft('');
			setPasscodeConfirm('');
			setPasscodeFeedback({
				type: 'success',
				text: passcodeEnabled ? 'Lock screen passcode updated.' : 'Lock screen passcode enabled.',
			});
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not save passcode.';
			setPasscodeFeedback({ type: 'error', text: msg });
			onError?.(msg);
		} finally {
			setSavingPasscode(false);
		}
	};

	const handleRemovePasscode = async () => {
		setPasscodeFeedback(null);
		setSavingPasscode(true);
		try {
			await onSetPasscode(null);
			triggerHaptic('light');
			setPasscodeDraft('');
			setPasscodeConfirm('');
			setPasscodeFeedback({ type: 'success', text: 'Lock screen passcode removed.' });
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not remove passcode.';
			setPasscodeFeedback({ type: 'error', text: msg });
			onError?.(msg);
		} finally {
			setSavingPasscode(false);
		}
	};

	const inputClass = `w-full px-3 py-2 rounded-lg text-[13px] border outline-none transition-colors ${
		darkMode
			? 'bg-white/[0.06] border-white/10 text-white placeholder-white/40 focus:border-[#0a84ff]'
			: 'bg-black/[0.03] border-black/10 text-black placeholder-black/40 focus:border-[#0a84ff]'
	}`;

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

			<Section title="Profile" darkMode={darkMode}>
				<div className="p-4 space-y-4">
					<div className="flex items-center gap-4">
						<div className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-xl font-bold shadow-sm shrink-0">
							{userAvatar ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={userAvatar} alt={displayName} className="w-full h-full object-cover" />
							) : (
								<span>{initial}</span>
							)}
						</div>
						<div className="min-w-0 flex-1 space-y-2">
							<div>
								<p className={`text-[15px] font-semibold truncate ${theme.text}`}>{displayName}</p>
								<p className={`text-[11px] ${theme.textSecondary} truncate`}>
									{cloudConfigured && cloudHandle
										? `${formatIlmiAddress(cloudHandle)} · Synced with iLmi Cloud`
										: 'Local Apple Account · Stored in this browser'}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-2">
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										avatarInputRef.current?.click();
									}}
									className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all"
								>
									<Camera aria-hidden="true" size={13} />
									<span>Upload Avatar</span>
								</button>
								{userAvatar && (
									<button
										type="button"
										onClick={() => {
											triggerHaptic('light');
											onUpdateUserAvatar('');
											void syncProfile(userName, '');
										}}
										className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 active:scale-[0.98] transition-all"
									>
										<Trash2 aria-hidden="true" size={12} />
										<span>Remove</span>
									</button>
								)}
							</div>
						</div>
					</div>

					<form
						onSubmit={handleSaveName}
						className="space-y-1.5 pt-2 border-t border-black/5 dark:border-white/10"
					>
						<label
							htmlFor="settings-display-name"
							className={`block text-xs font-medium ${theme.text}`}
						>
							Display Name
						</label>
						<div className="flex items-center gap-2">
							<input
								id="settings-display-name"
								type="text"
								maxLength={32}
								value={nameDraft}
								onChange={e => setNameDraft(e.target.value)}
								placeholder="Your name"
								className={inputClass}
							/>
							<button
								type="submit"
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0"
							>
								{nameSaved ? (
									<>
										<Check aria-hidden="true" size={13} />
										<span>Saved</span>
									</>
								) : (
									<span>Save</span>
								)}
							</button>
						</div>
					</form>
				</div>
			</Section>

			<Section title="iLmi Cloud" darkMode={darkMode}>
				<div className="p-4 space-y-3">
					<div className="flex items-center justify-between gap-2">
						<div className="min-w-0">
							<p className={`text-[13px] font-semibold truncate ${theme.text}`}>
								{cloudHandle ? formatIlmiAddress(cloudHandle) : 'Generating handle…'}
							</p>
							<p className={`text-[11px] ${theme.textSecondary}`}>
								{cloudConfigured
									? cloudStatus === 'connected'
										? `Live relay active · ${onlinePeers.length} peer${onlinePeers.length === 1 ? '' : 's'} online`
										: cloudStatus === 'connecting'
											? 'Connecting to live relay…'
											: 'Live relay configured'
									: 'Local mode · Add Supabase env keys to message & mail other users live'}
							</p>
						</div>
						<span
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
								cloudStatus === 'connected'
									? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
									: 'bg-black/5 dark:bg-white/10 text-[#8e8e93]'
							}`}
						>
							<span
								aria-hidden="true"
								className={`w-1.5 h-1.5 rounded-full ${
									cloudStatus === 'connected'
										? 'bg-ios-green'
										: cloudStatus === 'connecting'
											? 'bg-ios-orange'
											: 'bg-[#8e8e93]'
								}`}
							/>
							<span>
								{cloudStatus === 'connected'
									? 'Live'
									: cloudStatus === 'connecting'
										? 'Connecting'
										: 'Local'}
							</span>
						</span>
					</div>

					<form
						onSubmit={e => void handleSaveCloudHandle(e)}
						className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10"
					>
						<label
							htmlFor="settings-cloud-handle"
							className={`block text-xs font-medium ${theme.text}`}
						>
							Your @ilmi.os Handle
						</label>
						<div className="flex items-center gap-2">
							<div className="flex-1 flex items-center min-w-0">
								<input
									id="settings-cloud-handle"
									type="text"
									maxLength={24}
									value={handleDraft}
									onChange={e => setHandleDraft(e.target.value)}
									placeholder="yourname"
									aria-label="iLmi Cloud handle"
									className={`${inputClass} rounded-r-none border-r-0 font-mono`}
								/>
								<span
									className={`px-2.5 py-2 rounded-r-lg border text-[12px] font-mono shrink-0 ${
										darkMode
											? 'bg-white/[0.04] border-white/10 text-white/60'
											: 'bg-black/[0.04] border-black/10 text-black/60'
									}`}
								>
									@ilmi.os
								</span>
							</div>
							<button
								type="submit"
								disabled={savingHandle}
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0 disabled:opacity-50"
							>
								<span>{savingHandle ? 'Saving…' : 'Save'}</span>
							</button>
						</div>
						{handleFeedback && (
							<p
								role={handleFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									handleFeedback.type === 'error'
										? 'text-ios-red'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{handleFeedback.text}
							</p>
						)}
					</form>

					<div className="space-y-2.5 pt-2.5 border-t border-black/5 dark:border-white/10">
						<div className="flex items-center justify-between gap-2">
							<div className="min-w-0">
								<p className={`text-xs font-medium inline-flex items-center gap-1.5 ${theme.text}`}>
									<KeyRound aria-hidden="true" size={12} className="text-[#0a84ff] shrink-0" />
									<span>Cross-Device Sync Key</span>
								</p>
								<p className={`text-[11px] ${theme.textSecondary}`}>
									Keep private. Paste on another device to restore your handle, contacts, messages,
									and mail without a password.
								</p>
							</div>
							<button
								type="button"
								onClick={() => void handleCopySyncKey()}
								className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 active:scale-[0.98] transition-all ${
									darkMode
										? 'bg-white/10 hover:bg-white/15 text-white'
										: 'bg-black/[0.06] hover:bg-black/10 text-black'
								}`}
							>
								{copiedKey ? (
									<>
										<Check aria-hidden="true" size={12} className="text-emerald-500" />
										<span>Copied</span>
									</>
								) : (
									<>
										<Copy aria-hidden="true" size={12} />
										<span>Copy Key</span>
									</>
								)}
							</button>
						</div>

						<form onSubmit={e => void handleRestoreAccount(e)} className="flex items-center gap-2">
							<input
								type="password"
								value={restoreKeyDraft}
								onChange={e => setRestoreKeyDraft(e.target.value)}
								placeholder="Paste ilmi1.handle.key to switch device"
								aria-label="Account Sync Key"
								autoComplete="off"
								className={`${inputClass} font-mono`}
							/>
							<button
								type="submit"
								disabled={restoringAccount || !restoreKeyDraft.trim()}
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0 disabled:opacity-45"
							>
								<span>{restoringAccount ? 'Restoring…' : 'Restore'}</span>
							</button>
						</form>
						{restoreFeedback && (
							<p
								role={restoreFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									restoreFeedback.type === 'error'
										? 'text-ios-red'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{restoreFeedback.text}
							</p>
						)}
					</div>
				</div>
			</Section>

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

			<Section title="Lock Screen Passcode" darkMode={darkMode}>
				<div className="p-4 space-y-3">
					<div className="flex items-center justify-between gap-3">
						<div className="flex items-center gap-2.5 min-w-0">
							<div
								className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
									passcodeEnabled
										? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
										: 'bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400'
								}`}
							>
								{passcodeEnabled ? (
									<ShieldCheck aria-hidden="true" size={16} />
								) : (
									<Lock aria-hidden="true" size={16} />
								)}
							</div>
							<div className="min-w-0">
								<p className={`text-[13px] font-medium ${theme.text}`}>
									{passcodeEnabled ? '4-Digit Passcode Active' : 'No Passcode Set'}
								</p>
								<p className={`text-[11px] ${theme.textSecondary}`}>
									Require a 4-digit PIN to unlock the macOS and iOS lock screen.
								</p>
							</div>
						</div>
					</div>

					<form onSubmit={e => void handlePasscodeSubmit(e)} className="space-y-2.5">
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
							<div>
								<label
									htmlFor="settings-passcode-new"
									className={`block text-[11px] font-medium mb-1 ${theme.textSecondary}`}
								>
									{passcodeEnabled ? 'New 4-Digit Passcode' : '4-Digit Passcode'}
								</label>
								<input
									id="settings-passcode-new"
									type="password"
									inputMode="numeric"
									pattern="[0-9]*"
									maxLength={4}
									autoComplete="new-password"
									placeholder="0000"
									value={passcodeDraft}
									onChange={e => {
										setPasscodeDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
										setPasscodeFeedback(null);
									}}
									className={`${inputClass} tracking-[0.3em] font-mono`}
								/>
							</div>
							<div>
								<label
									htmlFor="settings-passcode-confirm"
									className={`block text-[11px] font-medium mb-1 ${theme.textSecondary}`}
								>
									Confirm Passcode
								</label>
								<input
									id="settings-passcode-confirm"
									type="password"
									inputMode="numeric"
									pattern="[0-9]*"
									maxLength={4}
									autoComplete="new-password"
									placeholder="0000"
									value={passcodeConfirm}
									onChange={e => {
										setPasscodeConfirm(e.target.value.replace(/\D/g, '').slice(0, 4));
										setPasscodeFeedback(null);
									}}
									className={`${inputClass} tracking-[0.3em] font-mono`}
								/>
							</div>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<button
								type="submit"
								disabled={savingPasscode}
								className="px-3 py-1.5 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] disabled:opacity-50 active:scale-[0.98] transition-all"
							>
								{passcodeEnabled ? 'Update Passcode' : 'Set Passcode'}
							</button>
							{passcodeEnabled && (
								<>
									<button
										type="button"
										disabled={savingPasscode}
										onClick={() => window.dispatchEvent(new CustomEvent('ilmi:lock-screen'))}
										className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 ${theme.text} text-xs font-medium disabled:opacity-50 active:scale-[0.98] transition-all`}
									>
										<Lock aria-hidden="true" size={12} />
										Lock Screen Now
									</button>
									<button
										type="button"
										disabled={savingPasscode}
										onClick={() => void handleRemovePasscode()}
										className="px-3 py-1.5 rounded-lg bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 disabled:opacity-50 active:scale-[0.98] transition-all"
									>
										Remove Passcode
									</button>
								</>
							)}
						</div>

						{passcodeFeedback && (
							<p
								role={passcodeFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									passcodeFeedback.type === 'error'
										? 'text-red-600 dark:text-red-400'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{passcodeFeedback.text}
							</p>
						)}
					</form>
				</div>
			</Section>
		</>
	);
}
