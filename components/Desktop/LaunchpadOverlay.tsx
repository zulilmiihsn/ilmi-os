'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { AppWindow, Search, X } from 'lucide-react';
import { useAppsStore } from '../../stores/apps';
import { isMacosApp } from '../../types';
import type { AppMetadata } from '../../types';
import { LiveCalendarIcon, LiveClockIcon } from '../Mobile/LiveAppIcon';

export function getMacosDisplayName(app: AppMetadata): string {
	const descriptor = Object.getOwnPropertyDescriptor(app, 'macosName');
	if (descriptor && typeof descriptor.value === 'string' && descriptor.value.length > 0) {
		return descriptor.value;
	}
	return app.name;
}

interface LaunchpadOverlayProps {
	isOpen: boolean;
	onClose: () => void;
	onLaunchApp: (app: AppMetadata, originEl?: HTMLElement | null) => void;
	returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

const FOCUSABLE_SELECTOR =
	'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function LaunchpadOverlay({
	isOpen,
	onClose,
	onLaunchApp,
	returnFocusRef,
}: LaunchpadOverlayProps) {
	const allApps = useAppsStore(state => state.apps);
	const [query, setQuery] = useState('');
	// Keep DOM warm after first open so subsequent opens skip re-mounting 20+ icons.
	const [hasOpened, setHasOpened] = useState(isOpen);
	const [isVisible, setIsVisible] = useState(false);
	const [isHidden, setIsHidden] = useState(!isOpen);
	const dialogRef = useRef<HTMLDivElement>(null);
	const searchInputRef = useRef<HTMLInputElement>(null);
	const previousFocusRef = useRef<Element | null>(null);
	const wasOpenRef = useRef(false);

	// Mount on first open, animate in on next frame; fade out then hide (keep warm) on close.
	useEffect(() => {
		if (isOpen) {
			setHasOpened(true);
			setIsHidden(false);
			let raf2 = 0;
			const raf1 = requestAnimationFrame(() => {
				raf2 = requestAnimationFrame(() => {
					setIsVisible(true);
					searchInputRef.current?.focus({ preventScroll: true });
				});
			});
			return () => {
				cancelAnimationFrame(raf1);
				if (raf2) cancelAnimationFrame(raf2);
			};
		}
		setIsVisible(false);
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			setIsHidden(true);
			return;
		}
		const timer = setTimeout(() => setIsHidden(true), 210);
		return () => clearTimeout(timer);
	}, [isOpen]);

	useEffect(() => {
		const el = dialogRef.current;
		if (el) el.inert = !isOpen;
	}, [isOpen, hasOpened]);

	const macosApps = useMemo(() => allApps.filter(isMacosApp), [allApps]);

	const filteredApps = useMemo(() => {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return macosApps;
		return macosApps.filter(app => {
			const displayName = getMacosDisplayName(app).toLowerCase();
			return (
				displayName.includes(trimmed) ||
				app.name.toLowerCase().includes(trimmed) ||
				app.id.toLowerCase().includes(trimmed)
			);
		});
	}, [macosApps, query]);

	useEffect(() => {
		if (isOpen) {
			wasOpenRef.current = true;
			previousFocusRef.current = document.activeElement;
			setQuery('');
			return;
		}

		if (wasOpenRef.current) {
			wasOpenRef.current = false;
			const returnTarget = returnFocusRef?.current ?? previousFocusRef.current;
			previousFocusRef.current = null;
			if (returnTarget instanceof HTMLElement && returnTarget.isConnected) {
				returnTarget.focus();
			}
		}
	}, [isOpen, returnFocusRef]);

	useEffect(() => {
		if (!isOpen) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				onClose();
				return;
			}

			if (event.key === 'Tab') {
				const dialog = dialogRef.current;
				if (!dialog) return;
				const focusables = Array.from(
					dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
				);
				if (focusables.length === 0) return;

				const first = focusables[0];
				const last = focusables[focusables.length - 1];
				if (!first || !last) return;

				if (event.shiftKey) {
					if (document.activeElement === first || !dialog.contains(document.activeElement)) {
						event.preventDefault();
						last.focus();
					}
				} else if (document.activeElement === last || !dialog.contains(document.activeElement)) {
					event.preventDefault();
					first.focus();
				}
			}
		};

		document.addEventListener('keydown', handleKeyDown, true);
		return () => document.removeEventListener('keydown', handleKeyDown, true);
	}, [isOpen, onClose]);

	if (!hasOpened && !isOpen) return null;

	const effectivelyHidden = !isOpen && isHidden;

	const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
		if (event.target === event.currentTarget) {
			onClose();
		}
	};

	const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'Enter') {
			const firstMatch = filteredApps[0];
			if (firstMatch) {
				event.preventDefault();
				onLaunchApp(firstMatch, null);
				onClose();
			}
		}
	};

	return (
		<div
			ref={dialogRef}
			role={isOpen ? 'dialog' : undefined}
			aria-modal={isOpen ? 'true' : undefined}
			aria-label={isOpen ? 'Applications' : undefined}
			aria-hidden={!isOpen}
			className={`fixed inset-0 z-[9990] flex flex-col items-center px-6 sm:px-10 pt-14 pb-12 select-none ${
				isVisible ? 'pointer-events-auto' : 'pointer-events-none'
			}`}
			style={{
				visibility: effectivelyHidden ? 'hidden' : 'visible',
				contentVisibility: effectivelyHidden ? 'hidden' : 'visible',
			}}
			onClick={handleBackdropClick}
			onContextMenu={e => {
				e.preventDefault();
				e.stopPropagation();
			}}
		>
			{/* Single non-transformed blurred scrim (24px blur, zero nested blur) */}
			<div
				aria-hidden="true"
				className={`absolute inset-0 bg-black/48 backdrop-blur-xl transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
					isVisible ? 'opacity-100' : 'opacity-0'
				}`}
				onClick={onClose}
			/>

			{/* Spatial macOS Launchpad zoom wrapper */}
			<div
				className="relative z-10 w-full flex-1 min-h-0 flex flex-col items-center"
				style={{
					contain: 'layout style',
					opacity: isVisible ? 1 : 0,
					transform: isVisible ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 0, 0) scale(1.04)',
					willChange: effectivelyHidden ? 'auto' : 'transform, opacity',
					transition:
						'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
				}}
				onClick={handleBackdropClick}
			>
			{/* Centered macOS Launchpad glass search pill (no nested backdrop-filter) */}
			<div className="w-full max-w-[280px] mb-10">
				<div className="flex items-center gap-2 rounded-full bg-white/16 border border-white/25 px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_24px_rgba(0,0,0,0.22)] transition-colors focus-within:bg-white/22 focus-within:border-white/45">
					<Search aria-hidden="true" size={15} className="text-white/75 shrink-0" />
					<input
						ref={searchInputRef}
						type="text"
						value={query}
						onChange={e => setQuery(e.target.value)}
						onKeyDown={handleSearchKeyDown}
						placeholder="Search"
						aria-label="Search applications"
						className="w-full bg-transparent text-sm text-white placeholder:text-white/65 outline-none"
					/>
					{query.length > 0 && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => {
								setQuery('');
								searchInputRef.current?.focus();
							}}
							className="flex items-center justify-center w-4 h-4 rounded-full bg-white/25 hover:bg-white/35 text-white transition-colors shrink-0"
						>
							<X aria-hidden="true" size={11} />
						</button>
					)}
				</div>
			</div>

			{/* Responsive Applications grid */}
			<div
				className="w-full max-w-[920px] flex-1 overflow-y-auto macos-scrollbar px-2"
				onClick={handleBackdropClick}
			>
				{filteredApps.length > 0 ? (
					<div
						className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-6 gap-y-8 justify-items-center content-start py-2"
						onClick={handleBackdropClick}
					>
						{filteredApps.map(app => {
							const displayName = getMacosDisplayName(app);
							const isImageIcon = app.icon.startsWith('/');
							return (
								<button
									key={app.id}
									type="button"
									data-launchpad-app={app.id}
									aria-label={`Launch ${displayName}`}
									onClick={e => {
										e.stopPropagation();
										onLaunchApp(app, e.currentTarget);
										onClose();
									}}
									className="group flex flex-col items-center gap-2.5 w-24 rounded-2xl p-2 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
								>
									<span className="relative w-16 h-16 flex items-center justify-center">
										{app.id === 'calendar' ? (
											<LiveCalendarIcon className="w-full h-full rounded-[22.5%] overflow-hidden" />
										) : app.id === 'clock' ? (
											<LiveClockIcon className="w-full h-full rounded-[22.5%] overflow-hidden" />
										) : isImageIcon ? (
											<Image
												src={app.icon}
												alt=""
												aria-hidden="true"
												fill
												loading="eager"
												decoding="async"
												className="object-contain"
												unoptimized
												sizes="64px"
											/>
										) : (
											<span className="w-full h-full flex items-center justify-center bg-[#2c2c2e] rounded-2xl text-white">
												<AppWindow aria-hidden="true" size={28} />
											</span>
										)}
									</span>
									<span className="text-[13px] font-medium text-white/95 [text-shadow:0_1px_3px_rgba(0,0,0,0.75)] text-center leading-tight line-clamp-2">
										{displayName}
									</span>
								</button>
							);
						})}
					</div>
				) : (
					<div className="flex flex-col items-center justify-center pt-16 text-white/65 text-sm">
						No Applications Found
					</div>
				)}
			</div>
			</div>
		</div>
	);
}

export default memo(LaunchpadOverlay);
