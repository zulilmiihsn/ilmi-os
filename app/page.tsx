'use client';

import { useEffect, useState, useMemo, useRef, type ComponentType } from 'react';
import { detectDevice } from '@/utils/deviceDetection';
import { debounce } from '@/utils/debounce';
import { RESIZE } from '@/constants';
import type { DeviceInfo } from '@/types';
import { computeLiquidGlassCssVars, useSettingsStore } from '@/stores/settings';
import { useAppsStore } from '@/stores/apps';
import { useCloudStore } from '@/stores/cloud';
import { useNotificationsStore } from '@/stores/notifications';
import { subscribeCrossTabSync } from '@/utils/crossTabSync';
import { startRemindersScheduler } from '@/utils/remindersScheduler';
import { INITIAL_BOOT_PROGRESS, preloadBootAssets, type BootPlatform } from '@/utils/bootPreload';
import BootScreen from '@/components/BootScreen';

type BootPhase = 'booting' | 'exiting' | 'done';

const shellCache: Partial<Record<BootPlatform, ComponentType>> = {};

async function loadShellComponent(platform: BootPlatform): Promise<ComponentType> {
	const cached = shellCache[platform];
	if (cached) return cached;
	const mod =
		platform === 'macos'
			? await import('@/components/Desktop/Desktop')
			: await import('@/components/Mobile/HomeScreen');
	shellCache[platform] = mod.default;
	return mod.default;
}

export default function Home() {
	const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
	const [bootPhase, setBootPhase] = useState<BootPhase>('booting');
	const [bootProgress, setBootProgress] = useState<number>(INITIAL_BOOT_PROGRESS);
	const [ActiveShell, setActiveShell] = useState<ComponentType | null>(null);
	const preloadedImagesRef = useRef<unknown[]>([]);
	const bootCompletedRef = useRef(false);
	const darkMode = useSettingsStore(state => state.darkMode);
	const glassTint = useSettingsStore(state => state.glassTint);
	const activePlatform: BootPlatform | null = deviceInfo
		? deviceInfo.platform === 'macos'
			? 'macos'
			: 'ios'
		: null;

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

	// Detect initial platform and listen for viewport/orientation changes
	useEffect(() => {
		if (typeof window === 'undefined') return;
		setDeviceInfo(detectDevice());

		window.addEventListener('resize', debouncedHandleResize);
		window.addEventListener('orientationchange', debouncedHandleResize);

		return () => {
			debouncedHandleResize.cancel();
			window.removeEventListener('resize', debouncedHandleResize);
			window.removeEventListener('orientationchange', debouncedHandleResize);
		};
	}, [debouncedHandleResize]);

	// Single-pass initial boot: preload target shell chunk + active wallpaper + platform app icons
	// before revealing the shell so the boot bar reflects real readiness and never replays twice.
	useEffect(() => {
		if (!activePlatform || bootCompletedRef.current) return;

		let cancelled = false;
		let revealTimer: ReturnType<typeof setTimeout> | null = null;

		const wallpaper = useSettingsStore.getState().wallpaper;
		const apps = useAppsStore.getState().apps;

		void preloadBootAssets({
			platform: activePlatform,
			wallpaper,
			apps,
			loadShell: () => loadShellComponent(activePlatform),
			onProgress: next => {
				if (cancelled) return;
				setBootProgress(prev => Math.max(prev, next));
			},
		}).then(({ shell, images }) => {
			if (cancelled) return;
			bootCompletedRef.current = true;
			preloadedImagesRef.current = images;
			setActiveShell(() => shell);
			setBootProgress(1);

			const reducedMotion =
				typeof window !== 'undefined' &&
				window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const barFinishDelay = reducedMotion ? 0 : 140;

			revealTimer = setTimeout(() => {
				if (cancelled) return;
				setBootPhase('exiting');
			}, barFinishDelay);
		});

		return () => {
			cancelled = true;
			if (revealTimer !== null) clearTimeout(revealTimer);
		};
	}, [activePlatform]);

	// Unmount BootScreen once its fade-out completes and release retained bitmap refs.
	useEffect(() => {
		if (bootPhase !== 'exiting') return;
		const reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const unmountTimer = setTimeout(
			() => {
				setBootPhase('done');
				preloadedImagesRef.current = [];
			},
			reducedMotion ? 0 : 220
		);
		return () => clearTimeout(unmountTimer);
	}, [bootPhase]);

	// Surface the first-visit Messages welcome notification once after initial boot settles.
	useEffect(() => {
		if (bootPhase !== 'done') return;
		const timer = setTimeout(() => {
			useNotificationsStore.getState().triggerWelcomeBanner();
		}, 1100);
		return () => clearTimeout(timer);
	}, [bootPhase]);

	// Post-boot shell switch (e.g. resizing browser across 1024px) swaps smoothly without replaying boot.
	useEffect(() => {
		if (!activePlatform || bootPhase === 'booting') return;
		let cancelled = false;
		void loadShellComponent(activePlatform).then(shell => {
			if (!cancelled) {
				setActiveShell(() => shell);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [activePlatform, bootPhase]);

	return (
		<>
			{bootPhase !== 'booting' && ActiveShell ? <ActiveShell /> : null}
			{bootPhase !== 'done' ? (
				<BootScreen progress={bootProgress} exiting={bootPhase === 'exiting'} />
			) : null}
		</>
	);
}
