'use client';

import { memo } from 'react';
import IosLockScreen from '@/components/Mobile/IosLockScreen';
import { useSettingsStore } from '@/stores/settings';
import MacosLockScreen from './MacosLockScreen';

export interface LockScreenProps {
	isOpen: boolean;
	wallpaper: string;
	onUnlock: () => void;
	variant?: 'macos' | 'ios';
}

// Tracks whether the initial boot/reload auto-lock check has already run in this
// browser tab session so resizing between Desktop and HomeScreen after unlocking
// does not unexpectedly re-lock the user.
let bootAutoLockConsumed = false;

/** True when a passcode is active and this tab session has not yet consumed its boot lock. */
export function consumeBootAutoLock(): boolean {
	if (bootAutoLockConsumed) return false;
	if (!useSettingsStore.persist.hasHydrated()) return false;
	bootAutoLockConsumed = true;
	return useSettingsStore.getState().passcodeHash !== null;
}

function LockScreen({ isOpen, wallpaper, onUnlock, variant = 'macos' }: LockScreenProps) {
	if (variant === 'ios') {
		return <IosLockScreen isOpen={isOpen} wallpaper={wallpaper} onUnlock={onUnlock} />;
	}
	return <MacosLockScreen isOpen={isOpen} wallpaper={wallpaper} onUnlock={onUnlock} />;
}

export default memo(LockScreen);
