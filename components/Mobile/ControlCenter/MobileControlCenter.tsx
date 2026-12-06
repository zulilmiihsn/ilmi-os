'use client';

import React, { useRef, useEffect, forwardRef, memo, useImperativeHandle } from 'react';
import { useControlCenterStore } from '../../../stores/controlCenter';
import { useSettingsStore } from '../../../stores/settings';
import { triggerHaptic } from '../../../utils/haptic';
import { useFocusTrap, useRestoreFocus } from '../../../utils/hooks';
import VerticalSlider from './VerticalSlider';
import ControlCenterConnectivity from './ControlCenterConnectivity';
import ControlCenterMedia from './ControlCenterMedia';
import ControlCenterFocusSection from './ControlCenterFocusSection';
import ControlCenterQuickGrid from './ControlCenterQuickGrid';

interface MobileControlCenterProps {
	isOpen: boolean;
	onClose: () => void;
	onOpenApp?: (appId: string) => void;
}

const MobileControlCenter = forwardRef<HTMLDivElement, MobileControlCenterProps>(
	function MobileControlCenter({ isOpen, onClose, onOpenApp }, ref) {
		const internalRef = useRef<HTMLDivElement>(null);
		const backdropRef = useRef<HTMLDivElement>(null);
		useImperativeHandle(ref, () => internalRef.current as HTMLDivElement);
		useRestoreFocus(isOpen, internalRef);
		useFocusTrap(isOpen, internalRef);

		useEffect(() => {
			if (!isOpen) return;
			internalRef.current?.focus({ preventScroll: true });
		}, [isOpen]);

		const wifi = useControlCenterStore(state => state.wifi);
		const bluetooth = useControlCenterStore(state => state.bluetooth);
		const airdrop = useControlCenterStore(state => state.airdrop);
		const airplaneMode = useControlCenterStore(state => state.airplaneMode);
		const flashlight = useControlCenterStore(state => state.flashlight);
		const orientationLock = useControlCenterStore(state => state.orientationLock);
		const silentMode = useControlCenterStore(state => state.silentMode);
		const activeFocus = useControlCenterStore(state => state.activeFocus);
		const brightness = useControlCenterStore(state => state.brightness);
		const volume = useControlCenterStore(state => state.volume);
		const toggleWifi = useControlCenterStore(state => state.toggleWifi);
		const toggleBluetooth = useControlCenterStore(state => state.toggleBluetooth);
		const toggleAirdrop = useControlCenterStore(state => state.toggleAirdrop);
		const toggleAirplaneMode = useControlCenterStore(state => state.toggleAirplaneMode);
		const toggleFlashlight = useControlCenterStore(state => state.toggleFlashlight);
		const toggleOrientationLock = useControlCenterStore(state => state.toggleOrientationLock);
		const toggleSilentMode = useControlCenterStore(state => state.toggleSilentMode);
		const setActiveFocus = useControlCenterStore(state => state.setActiveFocus);
		const setBrightness = useControlCenterStore(state => state.setBrightness);
		const setVolume = useControlCenterStore(state => state.setVolume);

		const darkMode = useSettingsStore(state => state.darkMode);
		const toggleDarkMode = useSettingsStore(state => state.toggleDarkMode);

		// Close on Escape when open
		useEffect(() => {
			if (!isOpen) return;
			const handleKeyDown = (e: KeyboardEvent) => {
				if (e.key === 'Escape') {
					triggerHaptic('light');
					onClose();
				}
			};
			window.addEventListener('keydown', handleKeyDown);
			return () => window.removeEventListener('keydown', handleKeyDown);
		}, [isOpen, onClose]);

		// Swipe-up dismiss tracking (supports touch + mouse pointer + bottom handle, RAF-batched)
		const dragStartRef = useRef<{ y: number; startTime: number; active: boolean } | null>(null);
		const dismissRafRef = useRef<number | null>(null);
		const pendingDismissYRef = useRef<number | null>(null);

		useEffect(() => {
			return () => {
				if (dismissRafRef.current !== null) cancelAnimationFrame(dismissRafRef.current);
			};
		}, []);

		const cancelDismissRaf = () => {
			if (dismissRafRef.current !== null) {
				cancelAnimationFrame(dismissRafRef.current);
				dismissRafRef.current = null;
			}
			pendingDismissYRef.current = null;
		};

		const startDismissDrag = (y: number, target: HTMLElement | null) => {
			if (!isOpen) return;
			if (target?.closest('.ios-vertical-slider, input')) return;
			if (target?.closest('button') && !target.closest('[data-cc-dismiss]')) return;
			dragStartRef.current = { y, startTime: Date.now(), active: true };
		};

		const moveDismissDrag = (y: number) => {
			if (!dragStartRef.current?.active || !internalRef.current || !isOpen) return;
			pendingDismissYRef.current = y;
			if (dismissRafRef.current !== null) return;
			dismissRafRef.current = requestAnimationFrame(() => {
				dismissRafRef.current = null;
				const latestY = pendingDismissYRef.current;
				pendingDismissYRef.current = null;
				if (latestY === null || !dragStartRef.current?.active || !internalRef.current) return;
				const deltaY = dragStartRef.current.y - latestY;
				internalRef.current.style.transition = 'none';
				if (deltaY > 0) {
					const progress = Math.min(1, deltaY / 260);
					const translateY = Math.min(deltaY * 0.45, 110);
					const scale = Math.max(0.93, 1 - progress * 0.06);
					const opacity = Math.max(0.15, 1 - progress * 0.85);
					internalRef.current.style.transform = `translate3d(0, -${translateY}px, 0) scale(${scale})`;
					internalRef.current.style.opacity = String(opacity);
					if (backdropRef.current) {
						const remaining = Math.max(0, 1 - progress);
						const blurPx = remaining > 0.02 ? Math.max(2, Math.round(remaining * 16) * 2) : 0;
						const satPct = 100 + Math.round(remaining * 8) * 10;
						const filterVal = blurPx > 0 ? `blur(${blurPx}px) saturate(${satPct}%)` : 'none';
						backdropRef.current.style.transition = 'none';
						backdropRef.current.style.opacity = '1';
						if (backdropRef.current.dataset.lastFilter !== filterVal) {
							backdropRef.current.dataset.lastFilter = filterVal;
							backdropRef.current.style.backdropFilter = filterVal;
							(
								backdropRef.current.style as CSSStyleDeclaration & {
									webkitBackdropFilter?: string;
								}
							).webkitBackdropFilter = filterVal;
						}
						const bg = `rgba(12, 12, 18, ${(0.34 * remaining).toFixed(2)})`;
						if (backdropRef.current.style.backgroundColor !== bg) {
							backdropRef.current.style.backgroundColor = bg;
						}
					}
				} else {
					// Subtle downward elastic rubber-band resistance
					const pullDown = Math.min(22, Math.abs(deltaY) * 0.16);
					internalRef.current.style.transform = `translate3d(0, ${pullDown}px, 0)`;
					internalRef.current.style.opacity = '1';
					if (backdropRef.current) {
						backdropRef.current.style.transition = 'none';
						backdropRef.current.style.opacity = '1';
					}
				}
			});
		};

		const resetDragStyles = () => {
			cancelDismissRaf();
			if (internalRef.current) {
				internalRef.current.style.transition = '';
				internalRef.current.style.transform = '';
				internalRef.current.style.opacity = '';
			}
			if (backdropRef.current) {
				delete backdropRef.current.dataset.lastFilter;
				backdropRef.current.style.transition = '';
				backdropRef.current.style.opacity = '';
				backdropRef.current.style.backdropFilter = '';
				(
					backdropRef.current.style as CSSStyleDeclaration & {
						webkitBackdropFilter?: string;
					}
				).webkitBackdropFilter = '';
				backdropRef.current.style.backgroundColor = '';
			}
		};

		const endDismissDrag = (y: number) => {
			if (!dragStartRef.current?.active || !isOpen) return;
			const deltaY = dragStartRef.current.y - y;
			const elapsed = Math.max(1, Date.now() - dragStartRef.current.startTime);
			const velocity = deltaY / elapsed;
			dragStartRef.current = null;
			resetDragStyles();

			// Swipe up to dismiss (distance > 60px or quick upward flick)
			if (deltaY > 60 || (deltaY > 30 && velocity > 0.3)) {
				triggerHaptic('medium');
				onClose();
			}
		};

		const handleTouchStart = (e: React.TouchEvent) => {
			const touch = e.touches[0];
			if (!touch) return;
			startDismissDrag(touch.clientY, e.target as HTMLElement | null);
		};

		const handleTouchMove = (e: React.TouchEvent) => {
			const touch = e.touches[0];
			if (!touch) return;
			moveDismissDrag(touch.clientY);
		};

		const handleTouchEnd = (e: React.TouchEvent) => {
			const touch = e.changedTouches[0];
			if (!touch) {
				dragStartRef.current = null;
				resetDragStyles();
				return;
			}
			endDismissDrag(touch.clientY);
		};

		const handleTouchCancel = () => {
			dragStartRef.current = null;
			resetDragStyles();
		};

		const handlePointerDown = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			startDismissDrag(e.clientY, e.target as HTMLElement | null);
		};

		const handlePointerMove = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			moveDismissDrag(e.clientY);
		};

		const handlePointerUp = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			endDismissDrag(e.clientY);
		};

		const handlePointerCancel = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			handleTouchCancel();
		};

		const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
			if (!isOpen || e.key !== 'Tab' || !e.shiftKey) return;
			const root = internalRef.current;
			if (!root || document.activeElement !== root) return;
			const items = Array.from(
				root.querySelectorAll<HTMLElement>(
					'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
				)
			).filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
			const last = items[items.length - 1];
			if (last) {
				e.preventDefault();
				last.focus();
			}
		};

		return (
			<>
				{/* Sibling non-transformed frosted backdrop: CSS classes own resting open/closed states so gesture cleanup never wipes blur */}
				<div
					ref={backdropRef}
					data-cc-backdrop="true"
					aria-hidden="true"
					onClick={() => {
						if (!isOpen) return;
						triggerHaptic('light');
						onClose();
					}}
					className={`fixed inset-0 ios-cc-backdrop ${isOpen ? 'ios-cc-backdrop-open' : ''}`}
				/>

				<div
					ref={internalRef}
					tabIndex={-1}
					role={isOpen ? 'dialog' : undefined}
					aria-modal={isOpen ? true : undefined}
					aria-label="Control Center"
					aria-hidden={!isOpen}
					onKeyDown={handleContainerKeyDown}
					onClick={e => {
						if (e.target === e.currentTarget) {
							triggerHaptic('light');
							onClose();
						}
					}}
					className={`ios-control-center ios-cc-panel ${isOpen ? 'ios-cc-panel-open' : ''} fixed inset-0 z-90 flex flex-col justify-between px-4 pt-[max(env(safe-area-inset-top),3.25rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)] select-none overflow-y-auto focus:outline-none`}
					onTouchStart={handleTouchStart}
					onTouchMove={handleTouchMove}
					onTouchEnd={handleTouchEnd}
					onTouchCancel={handleTouchCancel}
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onPointerCancel={handlePointerCancel}
				>
					<div className="w-full max-w-[375px] mx-auto space-y-3 pb-6 pt-4">
						{/* Row 1: 2x2 Connectivity Bento + 2x2 Now Playing Bento */}
					<div
						className="grid grid-cols-2 gap-3"
						style={{
							transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -10px, 0) scale(0.95)',
							transition: 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
							transitionDelay: isOpen ? '20ms' : '0ms',
						}}
					>
						<ControlCenterConnectivity
							airplaneMode={airplaneMode}
							airdrop={airdrop}
							wifi={wifi}
							bluetooth={bluetooth}
							onToggleAirplaneMode={toggleAirplaneMode}
							onToggleAirdrop={toggleAirdrop}
							onToggleWifi={toggleWifi}
							onToggleBluetooth={toggleBluetooth}
						/>
						<ControlCenterMedia />
					</div>

					{/* Row 2: Orientation + Silent Mode + Focus Capsule + Dual Vertical Sliders */}
					<div
						className="grid grid-cols-2 gap-3 items-stretch"
						style={{
							transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -14px, 0) scale(0.94)',
							transition: 'transform 0.44s cubic-bezier(0.22, 1, 0.36, 1)',
							transitionDelay: isOpen ? '55ms' : '0ms',
						}}
					>
						<ControlCenterFocusSection
							orientationLock={orientationLock}
							silentMode={silentMode}
							activeFocus={activeFocus}
							onToggleOrientationLock={toggleOrientationLock}
							onToggleSilentMode={toggleSilentMode}
							onSetActiveFocus={setActiveFocus}
						/>

						{/* Right Column: Volume & Brightness Vertical Liquid Sliders */}
						<div className="grid grid-cols-2 gap-3">
							<VerticalSlider value={volume} onChange={setVolume} icon="speaker" label="Volume" />
							<VerticalSlider
								value={brightness}
								onChange={setBrightness}
								icon="sun"
								label="Brightness"
							/>
						</div>
					</div>

					{/* Row 3 & 4: 4-Column Grid of Liquid Glass Bubble Buttons */}
					<div
						style={{
							transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -18px, 0) scale(0.93)',
							transition: 'transform 0.46s cubic-bezier(0.22, 1, 0.36, 1)',
							transitionDelay: isOpen ? '90ms' : '0ms',
						}}
					>
						<ControlCenterQuickGrid
							flashlight={flashlight}
							darkMode={darkMode}
							onToggleFlashlight={toggleFlashlight}
							onToggleDarkMode={toggleDarkMode}
							onClose={onClose}
							onOpenApp={onOpenApp}
						/>
					</div>
				</div>

					{/* Home Indicator Handle */}
					<div className="w-full pb-2 flex justify-center items-center">
						<button
							type="button"
							data-cc-dismiss="true"
							tabIndex={isOpen ? 0 : -1}
							aria-label="Close Control Center"
							onClick={() => {
								triggerHaptic('light');
								onClose();
							}}
							className="py-2 px-4 bg-transparent border-0 cursor-pointer touch-none group focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-full"
						>
							<span
								aria-hidden="true"
								className="block w-36 h-1.5 bg-white/70 rounded-full group-hover:bg-white group-active:scale-95 transition-all"
							/>
						</button>
					</div>
				</div>
			</>
		);
	}
);

export default memo(MobileControlCenter);
