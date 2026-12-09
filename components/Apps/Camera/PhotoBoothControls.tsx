'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
	Camera as CameraIcon,
	Film,
	Image as ImageIcon,
	RefreshCw,
	RotateCw,
	Video as VideoIcon,
} from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import { CameraFiltersIcon } from './CameraFiltersIcon';
import { getCssFilter } from './cameraFilters';
import {
	CAMERA_OVERLAYS,
	CameraMode,
	CameraOverlayType,
	FILTER_LABELS,
	FILTER_TYPES,
	FilterType,
	STRIP_THEMES,
	StripTheme,
} from './types';

interface PhotoBoothControlsProps {
	mode: CameraMode;
	setMode: (mode: CameraMode) => void;
	isRecording: boolean;
	lastPhoto: string | null;
	currentFilter: FilterType;
	setCurrentFilter: (filter: FilterType) => void;
	overlay: CameraOverlayType;
	setOverlay: (overlay: CameraOverlayType) => void;
	stripTheme: StripTheme;
	setStripTheme: (theme: StripTheme) => void;
	showEffects: boolean;
	toggleEffects: () => void;
	hasMultipleCameras: boolean;
	onShutterClick: () => void;
	flipCamera: () => void;
	rotateCamera: () => void;
}

export const PhotoBoothControls: React.FC<PhotoBoothControlsProps> = ({
	mode,
	setMode,
	isRecording,
	lastPhoto,
	currentFilter,
	setCurrentFilter,
	overlay,
	setOverlay,
	stripTheme,
	setStripTheme,
	showEffects,
	toggleEffects,
	hasMultipleCameras,
	onShutterClick,
	flipCamera,
	rotateCamera,
}) => {
	const isVideoMode = mode === 'VIDEO' || mode === 'SLO-MO';
	const isStripMode = mode === 'STRIP';
	const [effectsTab, setEffectsTab] = useState<'filters' | 'frames' | 'strip'>('filters');
	const activeEffectsTab = !isStripMode && effectsTab === 'strip' ? 'filters' : effectsTab;

	return (
		<>
			{/* Smooth Tier-1 Fast glide for minimal 4-Strip theme bar */}
			<div
				aria-hidden={!(isStripMode && !showEffects)}
				className="hidden @xl:grid shrink-0 overflow-hidden"
				style={{
					gridTemplateRows: isStripMode && !showEffects ? '1fr' : '0fr',
					opacity: isStripMode && !showEffects ? 1 : 0,
					visibility: isStripMode && !showEffects ? 'visible' : 'hidden',
					pointerEvents: isStripMode && !showEffects ? 'auto' : 'none',
					transition:
						'grid-template-rows 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
						(isStripMode && !showEffects ? '0s' : '220ms'),
				}}
			>
				<div className="min-h-0 overflow-hidden">
					<div
						role="group"
						aria-label="Photo strip theme"
						className="flex items-center justify-center gap-1.5 px-4 py-1.5 bg-[#18181a] border-t border-white/10"
					>
						<span className="text-[10.5px] font-medium text-white/45 mr-1">Strip</span>
						{STRIP_THEMES.map(item => {
							const active = stripTheme === item.id;
							return (
								<button
									key={item.id}
									type="button"
									tabIndex={isStripMode && !showEffects ? 0 : -1}
									onClick={() => {
										triggerHaptic('light');
										setStripTheme(item.id);
									}}
									aria-pressed={active}
									className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all duration-150 active:scale-95 ${
										active
											? 'bg-white/20 text-white shadow-xs'
											: 'text-white/60 hover:bg-white/[0.07] hover:text-white/90'
									}`}
								>
									{item.label}
								</button>
							);
						})}
					</div>
				</div>
			</div>

			{/* Smooth Tier-1 Fast glide for unified macOS Photo Booth Effects Tray (stays mounted for smooth close) */}
			<div
				aria-hidden={!showEffects}
				className="hidden @xl:grid shrink-0 overflow-hidden"
				style={{
					gridTemplateRows: showEffects ? '1fr' : '0fr',
					opacity: showEffects ? 1 : 0,
					visibility: showEffects ? 'visible' : 'hidden',
					pointerEvents: showEffects ? 'auto' : 'none',
					transition:
						'grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
						(showEffects ? '0s' : '240ms'),
				}}
			>
				<div className="min-h-0 overflow-hidden">
					<div
						role={showEffects ? 'region' : undefined}
						aria-label={showEffects ? 'Photo Booth effects' : undefined}
						className="flex items-center gap-3 px-4 py-2 bg-[#18181a] border-t border-white/10"
					>
						<div
							role="tablist"
							aria-label="Effects category"
							className="inline-flex shrink-0 items-center h-[28px] p-[3px] rounded-[9px] bg-white/[0.07] border border-white/[0.08] text-[11px]"
						>
							<button
								type="button"
								role="tab"
								tabIndex={showEffects ? 0 : -1}
								aria-selected={activeEffectsTab === 'filters'}
								onClick={() => setEffectsTab('filters')}
								className={`h-full px-2.5 inline-flex items-center justify-center rounded-[6px] leading-none font-medium transition-all duration-180 ${
									activeEffectsTab === 'filters'
										? 'bg-white/20 text-white'
										: 'text-white/55 hover:text-white/85'
								}`}
							>
								Filters
							</button>
							<button
								type="button"
								role="tab"
								tabIndex={showEffects ? 0 : -1}
								aria-selected={activeEffectsTab === 'frames'}
								onClick={() => setEffectsTab('frames')}
								className={`h-full px-2.5 inline-flex items-center justify-center rounded-[6px] leading-none font-medium transition-all duration-180 ${
									activeEffectsTab === 'frames'
										? 'bg-white/20 text-white'
										: 'text-white/55 hover:text-white/85'
								}`}
							>
								Frames
							</button>
							{isStripMode && (
								<button
									type="button"
									role="tab"
									tabIndex={showEffects ? 0 : -1}
									aria-selected={activeEffectsTab === 'strip'}
									onClick={() => setEffectsTab('strip')}
									className={`h-full px-2.5 inline-flex items-center justify-center rounded-[6px] leading-none font-medium transition-all duration-180 ${
										activeEffectsTab === 'strip'
											? 'bg-white/20 text-white'
											: 'text-white/55 hover:text-white/85'
									}`}
								>
									Strip
								</button>
							)}
						</div>

						<div
							key={activeEffectsTab}
							className="motion-fast-enter flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar"
						>
							{activeEffectsTab === 'filters' &&
								FILTER_TYPES.map(filter => {
									const active = currentFilter === filter;
									return (
										<button
											key={filter}
											type="button"
											tabIndex={showEffects ? 0 : -1}
											onClick={() => {
												triggerHaptic('light');
												setCurrentFilter(filter);
											}}
											aria-pressed={active}
											className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all duration-180 active:scale-95 ${
												active
													? 'bg-white/20 text-white ring-1 ring-white/25'
													: 'bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white'
											}`}
										>
											<span
												aria-hidden="true"
												className="w-3 h-3 rounded-[3px] shrink-0 bg-gradient-to-br from-[#d4a373] via-[#6b9080] to-[#3d5a80] border border-white/20"
												style={{ filter: getCssFilter(filter) }}
											/>
											<span>{FILTER_LABELS[filter]}</span>
										</button>
									);
								})}

							{activeEffectsTab === 'frames' &&
								CAMERA_OVERLAYS.map(item => {
									const active = overlay === item.id;
									return (
										<button
											key={item.id}
											type="button"
											tabIndex={showEffects ? 0 : -1}
											onClick={() => {
												triggerHaptic('light');
												setOverlay(item.id);
											}}
											aria-pressed={active}
											className={`shrink-0 px-3 py-1 rounded-md text-[11px] font-medium transition-all duration-180 active:scale-95 ${
												active
													? 'bg-white/20 text-white ring-1 ring-white/25'
													: 'bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white'
											}`}
										>
											{item.label}
										</button>
									);
								})}

							{activeEffectsTab === 'strip' &&
								STRIP_THEMES.map(item => {
									const active = stripTheme === item.id;
									return (
										<button
											key={item.id}
											type="button"
											tabIndex={showEffects ? 0 : -1}
											onClick={() => {
												triggerHaptic('light');
												setStripTheme(item.id);
											}}
											aria-pressed={active}
											className={`shrink-0 px-3 py-1 rounded-md text-[11px] font-medium transition-all duration-180 active:scale-95 ${
												active
													? 'bg-white/20 text-white ring-1 ring-white/25'
													: 'bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white'
											}`}
										>
											{item.label}
										</button>
									);
								})}
						</div>
					</div>
				</div>
			</div>

			{/* Authentic macOS Photo Booth Bottom Bar */}
			<div className="hidden @xl:flex h-[68px] shrink-0 items-center justify-between px-6 bg-[#1c1c1e] border-t border-white/10">
				{/* Left: Segmented Photo/Video Mode Switch + Gallery Thumbnail */}
				<div className="flex items-center gap-3 min-w-[168px]">
					<div
						role="tablist"
						aria-label="Capture mode"
						className="inline-flex items-center h-[34px] p-[3px] rounded-[9px] bg-white/[0.08] border border-white/10"
					>
						<button
							type="button"
							role="tab"
							aria-selected={!isVideoMode && !isStripMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('PHOTO');
							}}
							className={`inline-flex items-center justify-center gap-1.5 px-2.5 h-full rounded-[6px] text-xs leading-none font-medium transition-all ${
								!isVideoMode && !isStripMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<CameraIcon aria-hidden="true" size={13} />
							<span>Photo</span>
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={isStripMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('STRIP');
							}}
							className={`inline-flex items-center justify-center gap-1.5 px-2.5 h-full rounded-[6px] text-xs leading-none font-medium transition-all ${
								isStripMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<Film aria-hidden="true" size={13} />
							<span>4-Strip</span>
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={isVideoMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('VIDEO');
							}}
							className={`inline-flex items-center justify-center gap-1.5 px-2.5 h-full rounded-[6px] text-xs leading-none font-medium transition-all ${
								isVideoMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<VideoIcon aria-hidden="true" size={13} />
							<span>Video</span>
						</button>
					</div>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'photos' }));
						}}
						aria-label="View recent photos"
						title="Open Photos"
						className="w-9 h-9 rounded-lg border border-white/15 overflow-hidden flex items-center justify-center bg-white/[0.06] hover:bg-white/12 active:scale-95 transition-all shrink-0"
					>
						{lastPhoto ? (
							<Image
								src={lastPhoto}
								alt="Last photo"
								width={36}
								height={36}
								className="w-full h-full object-cover"
								unoptimized={true}
							/>
						) : (
							<ImageIcon aria-hidden="true" size={15} className="text-white/65" />
						)}
					</button>
				</div>

				{/* Center: Iconic macOS Photo Booth Red Shutter Button */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('medium');
						onShutterClick();
					}}
					aria-label={
						isVideoMode ? (isRecording ? 'Stop recording' : 'Start recording') : 'Take photo'
					}
					className="w-12 h-12 rounded-full bg-[#ff3b30] hover:bg-[#ff453a] ring-2 ring-white/25 ring-offset-2 ring-offset-[#1c1c1e] flex items-center justify-center shadow-lg active:scale-95 transition-all"
				>
					{isVideoMode ? (
						isRecording ? (
							<span aria-hidden="true" className="w-4 h-4 rounded-[4px] bg-white" />
						) : (
							<VideoIcon aria-hidden="true" size={20} className="text-white" />
						)
					) : (
						<CameraIcon aria-hidden="true" size={20} className="text-white" />
					)}
				</button>

				{/* Right: Effects Pill + Optional Flip Camera */}
				<div className="flex items-center justify-end gap-2 min-w-[168px]">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							toggleEffects();
						}}
						aria-expanded={showEffects}
						className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium border transition-all active:scale-95 ${
							showEffects || currentFilter !== 'none'
								? 'bg-white/20 border-white/30 text-white'
								: 'bg-white/[0.08] border-white/12 text-white/85 hover:bg-white/15'
						}`}
					>
						<CameraFiltersIcon size={14} />
						<span>Effects</span>
						{currentFilter !== 'none' && (
							<span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#e5b324]" />
						)}
					</button>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							rotateCamera();
						}}
						aria-label="Rotate camera orientation"
						title="Rotate camera"
						className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/12 flex items-center justify-center active:scale-95 transition-all"
					>
						<RotateCw aria-hidden="true" size={14} className="text-white/90" />
					</button>

					{hasMultipleCameras && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								flipCamera();
							}}
							aria-label="Switch camera"
							title="Switch camera"
							className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/12 flex items-center justify-center active:scale-95 transition-all"
						>
							<RefreshCw aria-hidden="true" size={14} className="text-white/90" />
						</button>
					)}
				</div>
			</div>
		</>
	);
};
