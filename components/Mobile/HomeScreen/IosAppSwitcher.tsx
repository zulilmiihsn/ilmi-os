'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';
import type { AppMetadata } from '@/types';
import { triggerHaptic } from '@/utils/haptic';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { LiveCalendarIcon, LiveClockIcon } from '../LiveAppIcon';

interface IosAppSwitcherProps {
	isOpen: boolean;
	apps: AppMetadata[];
	activeAppId: string | null;
	onSelectApp: (appId: string) => void;
	onQuitApp: (appId: string) => void;
	onQuitAll: () => void;
	onClose: () => void;
}

interface SwitcherCardProps {
	app: AppMetadata;
	index: number;
	isActive: boolean;
	isForcedDismiss: boolean;
	deckDepth: { scale: number; y: number; opacity: number; zIndex: number };
	registerNode: (id: string, el: HTMLDivElement | null) => void;
	onSelect: () => void;
	onQuit: () => void;
}

const APP_SURFACES: Record<string, { bg: string; accent: string }> = {
	music: { bg: 'from-[#2a1218] via-[#1b1215] to-[#110c0e]', accent: 'bg-[#fa2d48]/35' },
	safari: { bg: 'from-[#102235] via-[#141a24] to-[#0e1116]', accent: 'bg-[#0a84ff]/30' },
	messages: { bg: 'from-[#102918] via-[#131d17] to-[#0d120f]', accent: 'bg-[#34c759]/30' },
	phone: { bg: 'from-[#102819] via-[#131c16] to-[#0d110e]', accent: 'bg-[#30d158]/30' },
	photos: { bg: 'from-[#281e12] via-[#1c1713] to-[#110f0d]', accent: 'bg-[#ff9f0a]/30' },
	notes: { bg: 'from-[#2b2511] via-[#1d1a13] to-[#12100d]', accent: 'bg-[#ffd60a]/30' },
	reminders: { bg: 'from-[#112236] via-[#151b24] to-[#0e1116]', accent: 'bg-[#0a84ff]/30' },
	settings: { bg: 'from-[#242428] via-[#1a1a1d] to-[#111113]', accent: 'bg-white/15' },
	weather: { bg: 'from-[#194066] via-[#17304d] to-[#0e1c2e]', accent: 'bg-[#38bdf8]/35' },
	flappy: { bg: 'from-[#164b68] via-[#15364a] to-[#0e212e]', accent: 'bg-[#38bdf8]/35' },
	maps: { bg: 'from-[#142a1f] via-[#132019] to-[#0d1411]', accent: 'bg-[#34c759]/30' },
	camera: { bg: 'from-[#1e1e21] via-[#151517] to-[#0b0b0d]', accent: 'bg-white/15' },
	calculator: { bg: 'from-[#1c1c1e] via-[#141416] to-[#0c0c0d]', accent: 'bg-[#ff9f0a]/35' },
	clock: { bg: 'from-[#1c1c1e] via-[#141416] to-[#0c0c0d]', accent: 'bg-[#ff9f0a]/30' },
};

const CLEAR_STAGGER_MS = 75;
const CARD_FLY_OUT_MS = 260;
const DEFAULT_DEPTH = { scale: 1, y: 0, opacity: 1, zIndex: 20 };

function renderMiniIcon(app: AppMetadata, size: number) {
	if (app.id === 'calendar') {
		return <LiveCalendarIcon className="w-full h-full" size={size <= 32 ? 'compact' : 'default'} />;
	}
	if (app.id === 'clock') return <LiveClockIcon className="w-full h-full" />;
	if (app.icon.startsWith('/')) {
		return (
			<Image
				src={app.icon}
				alt=""
				width={size}
				height={size}
				draggable={false}
				className="w-full h-full object-cover pointer-events-none"
				unoptimized
			/>
		);
	}
	return <span className="text-xs font-bold text-white">{app.name.charAt(0)}</span>;
}

function SwitcherCard({
	app,
	index,
	isActive,
	isForcedDismiss,
	deckDepth,
	registerNode,
	onSelect,
	onQuit,
}: SwitcherCardProps) {
	const dragRef = useRef<{ x: number; y: number; time: number; locked: 'v' | 'h' | null } | null>(
		null
	);
	const movedRef = useRef(false);
	const quitTimerRef = useRef<number | null>(null);
	const [offsetY, setOffsetY] = useState(0);
	const [isDraggingY, setIsDraggingY] = useState(false);
	const [quitting, setQuitting] = useState(false);

	useEffect(() => {
		return () => {
			if (quitTimerRef.current !== null) window.clearTimeout(quitTimerRef.current);
		};
	}, []);

	const triggerQuit = () => {
		if (quitting || isForcedDismiss) return;
		setQuitting(true);
		triggerHaptic('medium');
		quitTimerRef.current = window.setTimeout(() => {
			quitTimerRef.current = null;
			onQuit();
		}, CARD_FLY_OUT_MS);
	};

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		if (quitting || isForcedDismiss) return;
		dragRef.current = { x: e.clientX, y: e.clientY, time: Date.now(), locked: null };
		movedRef.current = false;
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		const rec = dragRef.current;
		if (!rec || quitting || isForcedDismiss) return;
		const dx = e.clientX - rec.x;
		const dy = e.clientY - rec.y;
		if (!rec.locked && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
			rec.locked = Math.abs(dy) > Math.abs(dx) * 1.1 ? 'v' : 'h';
		}
		if (rec.locked === 'v') {
			movedRef.current = true;
			setIsDraggingY(true);
			// Natural iOS upward drag + subtle downward rubber-band resistance.
			setOffsetY(dy < 0 ? dy : dy * 0.16);
		}
	};

	const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
		const rec = dragRef.current;
		dragRef.current = null;
		setIsDraggingY(false);
		if (!rec || quitting || isForcedDismiss) return;
		const dy = e.clientY - rec.y;
		const elapsed = Math.max(1, Date.now() - rec.time);
		const upwardVelocity = -dy / elapsed;
		if (offsetY < -82 || (dy < -36 && upwardVelocity > 0.42)) {
			triggerQuit();
		} else {
			setOffsetY(0);
		}
	};

	const dismissing = quitting || isForcedDismiss;
	const surface = APP_SURFACES[app.id] ?? {
		bg: 'from-[#242428] via-[#1a1a1d] to-[#101012]',
		accent: 'bg-white/15',
	};

	const dragScale = offsetY < 0 ? Math.max(0.88, 1 + offsetY / 820) : 1;
	const totalScale = dismissing ? 0.84 : deckDepth.scale * dragScale;
	const totalY = dismissing ? -520 : deckDepth.y + offsetY;
	const totalOpacity = dismissing
		? 0
		: Math.max(0.18, deckDepth.opacity * (offsetY < 0 ? Math.max(0.3, 1 + offsetY / 280) : 1));

	return (
		<div
			ref={el => registerNode(app.id, el)}
			data-switcher-card={app.id}
			data-dismissing={dismissing ? 'true' : undefined}
			onClick={e => e.stopPropagation()}
			className={`snap-center shrink-0 w-[66vw] max-w-[266px] flex flex-col gap-2.5 select-none ${
				index > 0 ? '-ml-5' : ''
			}`}
			style={{
				zIndex: isDraggingY ? 40 : deckDepth.zIndex,
				transform: `translate3d(0, ${totalY}px, 0) scale(${totalScale})`,
				opacity: totalOpacity,
				transition: isDraggingY
					? 'none'
					: dismissing
						? `transform ${CARD_FLY_OUT_MS}ms cubic-bezier(0.32, 0, 0.2, 1), opacity ${CARD_FLY_OUT_MS - 40}ms ease-out`
						: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={finishPointer}
			onPointerCancel={finishPointer}
		>
			{/* iOS 26 Floating App Header Above Card */}
			<div className="flex items-center justify-between gap-2 px-1.5">
				<div className="flex items-center gap-2 min-w-0">
					<div className="w-[26px] h-[26px] rounded-[7px] overflow-hidden shrink-0 bg-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
						{renderMiniIcon(app, 26)}
					</div>
					<span className="text-[14px] font-semibold tracking-[-0.015em] text-white truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.55)]">
						{app.name}
					</span>
				</div>
				<button
					type="button"
					aria-label={`Close ${app.name}`}
					onClick={e => {
						e.stopPropagation();
						triggerQuit();
					}}
					className="ios-glass-wallpaper w-6 h-6 rounded-full flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform shrink-0"
				>
					<X aria-hidden="true" size={12.5} strokeWidth={2.5} />
				</button>
			</div>

			{/* iOS 26 Concentric Rounded App Screen Card */}
			<button
				type="button"
				aria-label={`Switch to ${app.name}`}
				onClick={e => {
					e.stopPropagation();
					if (movedRef.current) {
						movedRef.current = false;
						return;
					}
					triggerHaptic('light');
					onSelect();
				}}
				className={`relative w-full h-[60dvh] max-h-[504px] rounded-[38px] overflow-hidden bg-gradient-to-b ${surface.bg} border ${
					isActive ? 'border-white/30' : 'border-white/16'
				} shadow-[0_28px_64px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] flex flex-col justify-between p-4 text-left active:scale-[0.985] transition-transform`}
			>
				{/* Subtle Liquid Glass Top Specular Sheen */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/[0.11] to-transparent"
				/>

				{/* Authentic Mini Status Bar + Dynamic Island */}
				<div
					className="relative z-10 flex items-center justify-between px-1 pt-0.5"
					aria-hidden="true"
				>
					<span className="w-8 h-1.5 rounded-full bg-white/55" />
					<span className="w-[62px] h-[16px] rounded-full bg-black/85 border border-white/[0.06]" />
					<span className="w-9 h-1.5 rounded-full bg-white/55" />
				</div>

				{/* Clean App Preview Surface */}
				<div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3.5 px-3">
					<div
						className={`w-[68px] h-[68px] rounded-[18px] overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.45)] ring-1 ring-white/15 ${surface.accent}`}
					>
						{renderMiniIcon(app, 68)}
					</div>
					<div className="w-full max-w-[168px] space-y-2 opacity-40" aria-hidden="true">
						<div className="h-2.5 w-3/4 mx-auto rounded-full bg-white/40" />
						<div className="h-2 w-1/2 mx-auto rounded-full bg-white/25" />
					</div>
				</div>

				{/* Passive Home Indicator Silhouette */}
				<div className="relative z-10 flex justify-center pb-0.5" aria-hidden="true">
					<span className="w-24 h-[4px] rounded-full bg-white/40" />
				</div>
			</button>
		</div>
	);
}

function IosAppSwitcher({
	isOpen,
	apps,
	activeAppId,
	onSelectApp,
	onQuitApp,
	onQuitAll,
	onClose,
}: IosAppSwitcherProps) {
	const dialogRef = useRef<HTMLDivElement>(null);
	const deckRef = useRef<HTMLDivElement>(null);
	const cardNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
	const clearTimersRef = useRef<number[]>([]);
	const scrollRafRef = useRef<number | null>(null);
	const [clearingIds, setClearingIds] = useState<ReadonlySet<string>>(() => new Set());
	const [depths, setDepths] = useState<
		Record<string, { scale: number; y: number; opacity: number; zIndex: number }>
	>({});
	const presence = useAnimatedPresence(isOpen, 220);

	useRestoreFocus(isOpen, dialogRef);
	useFocusTrap(isOpen, dialogRef);

	const clearPendingCascade = useCallback(() => {
		clearTimersRef.current.forEach(id => window.clearTimeout(id));
		clearTimersRef.current = [];
	}, []);

	const registerCardNode = useCallback((id: string, el: HTMLDivElement | null) => {
		if (el) {
			cardNodesRef.current.set(id, el);
		} else {
			cardNodesRef.current.delete(id);
		}
	}, []);

	// Scroll-linked iOS 26 card deck perspective (scale, depth Y-drop, z-order, opacity).
	const updateDeckDepths = useCallback(() => {
		const deck = deckRef.current;
		if (!deck) return;
		const deckRect = deck.getBoundingClientRect();
		if (deckRect.width <= 0) return;
		const centerX = deckRect.left + deckRect.width / 2;
		const next: Record<string, { scale: number; y: number; opacity: number; zIndex: number }> = {};

		cardNodesRef.current.forEach((node, id) => {
			const rect = node.getBoundingClientRect();
			const cardCenter = rect.left + rect.width / 2;
			const dist = Math.abs(cardCenter - centerX) / Math.max(1, deckRect.width * 0.62);
			const clamped = Math.min(1.5, dist);
			next[id] = {
				scale: Number((1 - Math.min(0.13, clamped * 0.1)).toFixed(3)),
				y: Math.round(Math.min(16, clamped * 12)),
				opacity: Number((1 - Math.min(0.3, clamped * 0.22)).toFixed(3)),
				zIndex: Math.max(1, 25 - Math.round(clamped * 12)),
			};
		});
		setDepths(next);
	}, []);

	const handleDeckScroll = useCallback(() => {
		if (scrollRafRef.current !== null) return;
		scrollRafRef.current = window.requestAnimationFrame(() => {
			scrollRafRef.current = null;
			updateDeckDepths();
		});
	}, [updateDeckDepths]);

	useEffect(() => {
		if (!isOpen) {
			clearPendingCascade();
			setClearingIds(new Set());
			return;
		}
		const frame = window.requestAnimationFrame(() => {
			dialogRef.current?.focus({ preventScroll: true });
			updateDeckDepths();
		});
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				onClose();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => {
			window.cancelAnimationFrame(frame);
			document.removeEventListener('keydown', onKeyDown);
		};
	}, [isOpen, onClose, clearPendingCascade, updateDeckDepths]);

	useEffect(() => {
		if (!isOpen) return;
		const frame = window.requestAnimationFrame(updateDeckDepths);
		return () => window.cancelAnimationFrame(frame);
	}, [isOpen, apps.length, updateDeckDepths]);

	useEffect(() => {
		return () => {
			clearPendingCascade();
			if (scrollRafRef.current !== null) {
				window.cancelAnimationFrame(scrollRafRef.current);
				scrollRafRef.current = null;
			}
		};
	}, [clearPendingCascade]);

	// Staggered one-by-one upward swipe cascade when clearing all recent apps.
	const handleClearAllCascade = useCallback(() => {
		if (apps.length === 0 || clearingIds.size > 0) return;
		clearPendingCascade();
		const orderedIds = apps.map(app => app.id);

		orderedIds.forEach((id, idx) => {
			const timer = window.setTimeout(() => {
				triggerHaptic('light');
				setClearingIds(prev => {
					const next = new Set(prev);
					next.add(id);
					return next;
				});
			}, idx * CLEAR_STAGGER_MS);
			clearTimersRef.current.push(timer);
		});

		const finishTimer = window.setTimeout(
			() => {
				clearTimersRef.current = [];
				setClearingIds(new Set());
				onQuitAll();
			},
			(orderedIds.length - 1) * CLEAR_STAGGER_MS + CARD_FLY_OUT_MS + 40
		);
		clearTimersRef.current.push(finishTimer);
	}, [apps, clearingIds.size, clearPendingCascade, onQuitAll]);

	const handleBackdropDismiss = useCallback(() => {
		if (clearingIds.size > 0) return;
		triggerHaptic('light');
		onClose();
	}, [clearingIds.size, onClose]);

	if (!presence.mounted) return null;

	const isClearing = clearingIds.size > 0;

	return (
		<div
			ref={dialogRef}
			tabIndex={-1}
			role="dialog"
			aria-modal="true"
			aria-label="App Switcher"
			onClick={handleBackdropDismiss}
			className={`${
				presence.exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'
			} fixed inset-0 z-[85] flex flex-col focus:outline-none select-none`}
		>
			{/* Sibling blur backdrop avoids nesting backdrop-filter buttons inside a Backdrop Root */}
			<div
				aria-hidden="true"
				className="absolute inset-0 bg-black/38 backdrop-blur-2xl pointer-events-none"
			/>

			<div className="relative z-10 flex-1 flex flex-col justify-between pt-[calc(env(safe-area-inset-top,0px)+52px)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
				{/* Minimal Top Floating Action (Clear All only when >= 2 apps) */}
				<div className="px-5 h-9 flex items-center justify-end shrink-0">
					{apps.length >= 2 && !isClearing && (
						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								handleClearAllCascade();
							}}
							className="ios-glass-wallpaper px-3.5 h-8 rounded-full text-[12.5px] font-semibold text-white active:scale-95 transition-transform"
						>
							Clear All
						</button>
					)}
				</div>

				{/* Overlapping Cascading Card Deck */}
				{apps.length > 0 ? (
					<div
						ref={deckRef}
						onScroll={handleDeckScroll}
						className={`${
							presence.exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'
						} flex-1 flex items-center overflow-x-auto snap-x snap-mandatory px-[17vw] no-scrollbar`}
					>
						{apps.map((app, index) => (
							<SwitcherCard
								key={app.id}
								app={app}
								index={index}
								isActive={app.id === activeAppId}
								isForcedDismiss={clearingIds.has(app.id)}
								deckDepth={depths[app.id] ?? DEFAULT_DEPTH}
								registerNode={registerCardNode}
								onSelect={() => onSelectApp(app.id)}
								onQuit={() => onQuitApp(app.id)}
							/>
						))}
					</div>
				) : (
					<div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
						<p className="text-[17px] font-semibold tracking-tight text-white/85">No Recent Apps</p>
					</div>
				)}

				{/* Passive Bottom Spacing (tap anywhere to return to Home Screen) */}
				<div className="h-4 shrink-0" aria-hidden="true" />
			</div>
		</div>
	);
}

export default memo(IosAppSwitcher);
