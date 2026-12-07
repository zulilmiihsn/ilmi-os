'use client';

import { useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { detectDevice } from '../utils/deviceDetection';
import { debounce } from '../utils/debounce';
import { RESIZE } from '../constants';
import type { DeviceInfo } from '../types';
import { computeLiquidGlassCssVars, useSettingsStore } from '../stores/settings';
import { useCloudStore } from '../stores/cloud';
import { subscribeCrossTabSync } from '../utils/crossTabSync';
import { startRemindersScheduler } from '../utils/remindersScheduler';
import BootScreen from '../components/BootScreen';

const Desktop = dynamic(() => import('../components/Desktop/Desktop'), {
	ssr: false,
	loading: () => <BootScreen />,
});

const HomeScreen = dynamic(() => import('../components/Mobile/HomeScreen'), {
	ssr: false,
	loading: () => <BootScreen />,
});

export default function Home() {
	const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
	const darkMode = useSettingsStore(state => state.darkMode);
	const glassTint = useSettingsStore(state => state.glassTint);

	// Keep settings, notifications, control center, and app layout synced across tabs
	useEffect(() => {
		return subscribeCrossTabSync();
	}, []);

	// Fire OS notifications for scheduled Reminders even when the app is closed or minimized
	useEffect(() => {
		return startRemindersScheduler();
	}, []);

	// Initialize local @ilmi.os handle and connect to live Supabase relay when configured
	useEffect(() => {
		const cloud = useCloudStore.getState();
		cloud.initIdentity();
		if (cloud.configured) {
			void cloud.connect();
		}
		return () => {
			useCloudStore.getState().disconnect();
		};
	}, []);

	// Sync dark mode class with store
	useEffect(() => {
		if (typeof window !== 'undefined') {
			if (darkMode) {
				document.documentElement.classList.add('dark');
			} else {
				document.documentElement.classList.remove('dark');
			}
		}
	}, [darkMode]);

	// Sync Liquid Glass tint CSS variables onto <html> without re-rendering app trees
	useEffect(() => {
		if (typeof window === 'undefined') return;
		const rootStyle = document.documentElement.style;
		const vars = computeLiquidGlassCssVars(glassTint);
		for (const [key, value] of Object.entries(vars)) {
			rootStyle.setProperty(key, value);
		}
	}, [glassTint]);

	// Debounced resize handler to prevent excessive re-renders
	const debouncedHandleResize = useMemo(
		() => debounce(() => setDeviceInfo(detectDevice()), RESIZE.DEBOUNCE_DELAY),
		[]
	);

	useEffect(() => {
		if (typeof window !== 'undefined') {
			setDeviceInfo(detectDevice());

			window.addEventListener('resize', debouncedHandleResize);
			window.addEventListener('orientationchange', debouncedHandleResize);

			return () => {
				debouncedHandleResize.cancel();
				window.removeEventListener('resize', debouncedHandleResize);
				window.removeEventListener('orientationchange', debouncedHandleResize);
			};
		}
	}, [debouncedHandleResize]);

	if (!deviceInfo) {
		return <BootScreen />;
	}

	return deviceInfo.platform === 'macos' ? <Desktop /> : <HomeScreen />;
}
