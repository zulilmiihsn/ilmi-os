'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
	Check,
	Download,
	FolderPlus,
	Image as ImageIcon,
	Share,
	Smartphone,
	Sticker,
	X,
} from 'lucide-react';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useDarkStatusBar } from '@/utils/hooks/useDarkStatusBar';
import { triggerHaptic } from '@/utils/haptic';
import { appendPhoto } from '@/utils/photoStorage';
import { generateId } from '@/utils/id';
import { shareOrDownloadDataUrl } from '@/utils/shareFile';
import {
	LOCK_HEIGHT,
	LOCK_WIDTH,
	STORY_HEIGHT,
	STORY_WIDTH,
	formatDefaultLockTime,
	renderIosStickerDataUrl,
	renderLockScreenCard,
	renderStoryMockupCard,
	type LockClockFont,
	type LockNotifApp,
	type StickerEffect,
	type StickerShape,
	type StoryBackgroundMode,
	type StoryFrameStyle,
} from '../socialStudioUtils';
import { LockScreenControls } from './LockScreenControls';
import { StoryControls } from './StoryControls';
import { StickerControls } from './StickerControls';

type StudioTab = 'lockscreen' | 'story' | 'sticker';

interface PhotoShareStudioProps {
	sourceUrl: string;
	photoTitle?: string;
	onClose: () => void;
	onSavedToLibrary?: (message: string) => void;
}

export const PhotoShareStudio: React.FC<PhotoShareStudioProps> = ({
	sourceUrl,
	photoTitle,
	onClose,
	onSavedToLibrary,
}) => {
	const rootRef = useRef<HTMLDivElement>(null);
	const closeBtnRef = useRef<HTMLButtonElement>(null);
	useRestoreFocus(true, rootRef);
	useFocusTrap(true, rootRef);
	useDarkStatusBar(true);

	const [initialClock] = useState(() => formatDefaultLockTime());
	const [tab, setTab] = useState<StudioTab>('lockscreen');

	// Lock Screen options
	const [clockFont, setClockFont] = useState<LockClockFont>('classic');
	const [clockColor, setClockColor] = useState<string>('#ffffff');
	const [timeText, setTimeText] = useState<string>(initialClock.timeText);
	const [dateText, setDateText] = useState<string>(initialClock.dateText);
	const [showNotif, setShowNotif] = useState<boolean>(true);
	const [notifApp, setNotifApp] = useState<LockNotifApp>('Messages');
	const [notifTitle, setNotifTitle] = useState<string>('Messages');
	const [notifBody, setNotifBody] = useState<string>('wait — you built this inside a browser?!');
	const [notifTime, setNotifTime] = useState<string>('now');

	// Story & iPhone Mockup options
	const [storyStyle, setStoryStyle] = useState<StoryFrameStyle>('story');
	const [storyBackground, setStoryBackground] = useState<StoryBackgroundMode>('blur');
	const [storySubjectScale, setStorySubjectScale] = useState<number>(1);
	const [storyCaption, setStoryCaption] = useState<string>('');
	const [showDate, setShowDate] = useState<boolean>(true);
	const [showWatermark, setShowWatermark] = useState<boolean>(true);

	// iOS Sticker options
	const [stickerShape, setStickerShape] = useState<StickerShape>('rounded');
	const [stickerEffect, setStickerEffect] = useState<StickerEffect>('foil');
	const [stickerLabel, setStickerLabel] = useState<string>('');

	// Live preview state
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [rendering, setRendering] = useState<boolean>(false);
	const [actionBusy, setActionBusy] = useState<boolean>(false);
	const [toast, setToast] = useState<string | null>(null);
	const [closing, setClosing] = useState<boolean>(false);
	const closeTimerRef = useRef<number | null>(null);

	useEffect(() => {
		closeBtnRef.current?.focus();
		return () => {
			if (closeTimerRef.current !== null) {
				window.clearTimeout(closeTimerRef.current);
			}
		};
	}, []);

	const requestClose = () => {
		if (closing) return;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 210);
	};

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				if (!closing) {
					setClosing(true);
					closeTimerRef.current = window.setTimeout(() => {
						closeTimerRef.current = null;
						onClose();
					}, 210);
				}
			}
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [closing, onClose]);

	// Re-render live studio preview whenever controls change (debounced 140ms)
	useEffect(() => {
		let cancelled = false;
		setRendering(true);
		const timer = window.setTimeout(() => {
			const job =
				tab === 'lockscreen'
					? renderLockScreenCard(sourceUrl, {
							clockFont,
							clockColor,
							timeText,
							dateText,
							showNotif,
							notifApp,
							notifTitle,
							notifBody,
							notifTime,
							showWatermark,
						})
					: tab === 'story'
						? renderStoryMockupCard(sourceUrl, {
								style: storyStyle,
								background: storyBackground,
								subjectScale: storySubjectScale,
								caption: storyCaption,
								showDate,
								showWatermark,
							})
						: renderIosStickerDataUrl(sourceUrl, {
								shape: stickerShape,
								effect: stickerEffect,
								label: stickerLabel,
							});

			void job
				.then(url => {
					if (!cancelled) {
						setPreviewUrl(url);
					}
				})
				.catch(() => {
					if (!cancelled) setToast('Could not render preview.');
				})
				.finally(() => {
					if (!cancelled) setRendering(false);
				});
		}, 140);

		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [
		tab,
		sourceUrl,
		clockFont,
		clockColor,
		timeText,
		dateText,
		showNotif,
		notifApp,
		notifTitle,
		notifBody,
		notifTime,
		storyStyle,
		storyBackground,
		storySubjectScale,
		storyCaption,
		showDate,
		showWatermark,
		stickerShape,
		stickerEffect,
		stickerLabel,
	]);

	const buildExportFilename = () =>
		tab === 'lockscreen'
			? `ilmi-lockscreen-${Date.now()}.png`
			: tab === 'story'
				? `ilmi-${storyStyle}-${Date.now()}.png`
				: `ilmi-sticker-${Date.now()}.png`;

	const handleShareOrDownload = async () => {
		if (!previewUrl || actionBusy) return;
		setActionBusy(true);
		setToast(null);
		try {
			triggerHaptic('medium');
			const outcome = await shareOrDownloadDataUrl(
				previewUrl,
				buildExportFilename(),
				photoTitle || 'Created on iLmi OS'
			);
			if (outcome === 'shared') {
				setToast('Opened Share Sheet.');
			} else if (outcome === 'downloaded') {
				setToast('Saved PNG to device.');
			}
		} catch {
			setToast('Could not share or export PNG.');
		} finally {
			setActionBusy(false);
		}
	};

	const handleDownloadDirect = () => {
		if (!previewUrl) return;
		triggerHaptic('light');
		const link = document.createElement('a');
		link.href = previewUrl;
		link.download = buildExportFilename();
		link.click();
		setToast('Downloaded high-res PNG.');
	};

	const handleSaveToLibrary = () => {
		if (!previewUrl || actionBusy) return;
		setActionBusy(true);
		try {
			const label =
				tab === 'lockscreen'
					? 'iOS Lock Screen Card'
					: tab === 'story'
						? 'iOS Story Card'
						: 'iOS Sticker';
			const saved = appendPhoto({
				id: generateId('photo'),
				url: previewUrl,
				date: new Date().toISOString(),
				type: 'photo',
				source: 'camera',
				isFavorite: false,
				title: label,
			});
			if (!saved.ok) {
				setToast(saved.message);
				return;
			}
			triggerHaptic('medium');
			setToast(`Saved ${label} to Photos.`);
			onSavedToLibrary?.(`Saved ${label} to Photos.`);
		} finally {
			setActionBusy(false);
		}
	};

	// Proportional CSS preview geometry: width, height, and corner radius scale together at every viewport
	const lockPreviewW = `min(100cqw, calc(min(100cqh, 560px) * ${LOCK_WIDTH} / ${LOCK_HEIGHT}))`;
	const storyPreviewW = `min(100cqw, calc(min(100cqh, 540px) * ${STORY_WIDTH} / ${STORY_HEIGHT}))`;
	const stickerPreviewSize = 'min(100cqw, 100cqh, 300px)';

	return (
		<div
			ref={rootRef}
			role="dialog"
			aria-modal="true"
			aria-label="iOS Share Studio"
			onClick={e => e.stopPropagation()}
			className={`@container ${closing ? 'motion-smooth-sheet-exit pointer-events-none' : 'motion-smooth-sheet'} absolute inset-0 z-60 flex flex-col bg-[#0d0d0f]/92 backdrop-blur-2xl text-white overflow-hidden font-sans`}
		>
			{/* macOS / iOS Sheet Toolbar (2-row on mobile/narrow, single-row on desktop) */}
			<div className="px-3.5 py-2.5 bg-[#1c1c1e]/90 border-b border-white/10 shrink-0 flex flex-col gap-2 @[640px]:flex-row @[640px]:items-center @[640px]:justify-between">
				<div className="flex items-center justify-between gap-2 @[640px]:contents">
					<div className="flex items-center gap-2 min-w-0 @[640px]:order-1">
						<span className="w-6 h-6 rounded-[7px] bg-white/10 border border-white/12 flex items-center justify-center shrink-0">
							<Share aria-hidden="true" className="w-3.5 h-3.5 text-white/90" />
						</span>
						<h2 className="text-[13.5px] font-semibold tracking-tight text-white/95 whitespace-nowrap">
							Share Studio
						</h2>
					</div>

					<button
						ref={closeBtnRef}
						type="button"
						onClick={requestClose}
						aria-label="Close Share Studio"
						className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/18 text-white/85 flex items-center justify-center active:scale-95 transition-all shrink-0 @[640px]:order-3"
					>
						<X aria-hidden="true" className="w-4 h-4" />
					</button>
				</div>

				{/* Apple Segmented Control */}
				<div
					role="tablist"
					aria-label="Share studio mode"
					className="grid grid-cols-3 @[640px]:inline-flex items-center p-[3px] rounded-[10px] bg-white/[0.08] border border-white/[0.08] text-[11.5px] font-medium @[640px]:order-2"
				>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'lockscreen'}
						onClick={() => {
							triggerHaptic('light');
							setTab('lockscreen');
						}}
						className={`inline-flex items-center justify-center gap-1.5 h-[30px] @[640px]:h-[26px] px-2.5 @[640px]:px-3 rounded-[7px] leading-none whitespace-nowrap transition-all ${
							tab === 'lockscreen'
								? 'bg-[#3a3a3c] text-white shadow-sm'
								: 'text-white/65 hover:text-white/90'
						}`}
					>
						<Smartphone aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
						<span>Lock Screen</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'story'}
						onClick={() => {
							triggerHaptic('light');
							setTab('story');
						}}
						className={`inline-flex items-center justify-center gap-1.5 h-[30px] @[640px]:h-[26px] px-2.5 @[640px]:px-3 rounded-[7px] leading-none whitespace-nowrap transition-all ${
							tab === 'story'
								? 'bg-[#3a3a3c] text-white shadow-sm'
								: 'text-white/65 hover:text-white/90'
						}`}
					>
						<ImageIcon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
						<span>Story</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'sticker'}
						onClick={() => {
							triggerHaptic('light');
							setTab('sticker');
						}}
						className={`inline-flex items-center justify-center gap-1.5 h-[30px] @[640px]:h-[26px] px-2.5 @[640px]:px-3 rounded-[7px] leading-none whitespace-nowrap transition-all ${
							tab === 'sticker'
								? 'bg-[#3a3a3c] text-white shadow-sm'
								: 'text-white/65 hover:text-white/90'
						}`}
					>
						<Sticker aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
						<span>Sticker</span>
					</button>
				</div>
			</div>

			{/* Main Split Workspace (container-responsive for macOS windows & iOS) */}
			<div className="flex-1 min-h-0 flex flex-col @[640px]:flex-row overflow-hidden">
				{/* Live High-Res Preview Stage */}
				<div className="flex-1 min-w-0 min-h-[180px] flex items-center justify-center p-3 @[640px]:p-4 bg-[#0d0d10] relative overflow-hidden">
					<div
						className="w-full h-full min-w-0 min-h-0 flex items-center justify-center"
						style={{ containerType: 'size' }}
					>
						<div
							data-testid="share-studio-preview"
							style={
								tab === 'sticker'
									? {
											width: stickerPreviewSize,
											height: stickerPreviewSize,
											borderRadius: `calc(${stickerPreviewSize} * 0.08)`,
										}
									: tab === 'lockscreen'
										? {
												width: lockPreviewW,
												height: `min(100cqh, 560px, calc(100cqw * ${LOCK_HEIGHT} / ${LOCK_WIDTH}))`,
												borderRadius: `calc(${lockPreviewW} * 0.14)`,
											}
										: {
												width: storyPreviewW,
												height: `min(100cqh, 540px, calc(100cqw * ${STORY_HEIGHT} / ${STORY_WIDTH}))`,
												borderRadius: `calc(${storyPreviewW} * 0.075)`,
											}
							}
							className={`relative flex items-center justify-center overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.68)] transition-[width,height,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
								tab === 'sticker'
									? 'ring-1 ring-white/12 bg-[conic-gradient(#26262a_90deg,#18181b_90deg_180deg,#26262a_180deg_270deg,#18181b_270deg)] [background-size:20px_20px]'
									: tab === 'lockscreen'
										? 'ring-[1.5px] ring-white/18 bg-black'
										: storyBackground === 'none'
											? 'ring-1 ring-white/14 bg-[conic-gradient(#26262a_90deg,#18181b_90deg_180deg,#26262a_180deg_270deg,#18181b_270deg)] [background-size:20px_20px]'
											: 'ring-1 ring-white/14 bg-black'
							}`}
						>
							{previewUrl ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img
									src={previewUrl}
									alt="Live share card preview"
									className={`w-full h-full object-contain block transition-opacity duration-150 ${
										rendering ? 'opacity-65' : 'opacity-100'
									}`}
								/>
							) : (
								<div className="w-full h-full animate-pulse bg-white/6" />
							)}
						</div>
					</div>

					{toast && (
						<div
							role="status"
							className="motion-fast-enter absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full ios-glass-pill-dark text-[11.5px] font-medium flex items-center gap-1.5"
						>
							<Check aria-hidden="true" className="w-3.5 h-3.5 text-ios-green" />
							<span>{toast}</span>
						</div>
					)}
				</div>

				{/* Grouped Inset Inspector Sidebar */}
				<div className="w-full @[640px]:w-[296px] shrink-0 border-t @[640px]:border-t-0 @[640px]:border-l border-white/10 bg-[#141416] flex flex-col max-h-[50%] @[640px]:max-h-none">
					<div
						key={tab}
						className="motion-fast-enter flex-1 overflow-y-auto p-3 space-y-2.5 text-xs"
					>
						{tab === 'lockscreen' && (
							<LockScreenControls
								clockFont={clockFont}
								setClockFont={setClockFont}
								clockColor={clockColor}
								setClockColor={setClockColor}
								timeText={timeText}
								setTimeText={setTimeText}
								dateText={dateText}
								setDateText={setDateText}
								showNotif={showNotif}
								setShowNotif={setShowNotif}
								notifApp={notifApp}
								setNotifApp={setNotifApp}
								notifTitle={notifTitle}
								setNotifTitle={setNotifTitle}
								notifBody={notifBody}
								setNotifBody={setNotifBody}
								notifTime={notifTime}
								setNotifTime={setNotifTime}
							/>
						)}

						{tab === 'story' && (
							<StoryControls
								storyStyle={storyStyle}
								setStoryStyle={setStoryStyle}
								storyBackground={storyBackground}
								setStoryBackground={setStoryBackground}
								storySubjectScale={storySubjectScale}
								setStorySubjectScale={setStorySubjectScale}
								storyCaption={storyCaption}
								setStoryCaption={setStoryCaption}
								showDate={showDate}
								setShowDate={setShowDate}
								showWatermark={showWatermark}
								setShowWatermark={setShowWatermark}
							/>
						)}

						{tab === 'sticker' && (
							<StickerControls
								stickerShape={stickerShape}
								setStickerShape={setStickerShape}
								stickerEffect={stickerEffect}
								setStickerEffect={setStickerEffect}
								stickerLabel={stickerLabel}
								setStickerLabel={setStickerLabel}
							/>
						)}
					</div>

					{/* Native Bottom Export Actions (compact single-row with iOS home-bar clearance on mobile) */}
					<div className="px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),1.5rem)] @[640px]:p-3 border-t border-white/10 bg-[#1c1c1e]/92">
						<div className="flex items-center gap-2 @[640px]:flex-col @[640px]:items-stretch">
							<button
								type="button"
								onClick={() => void handleShareOrDownload()}
								disabled={!previewUrl || actionBusy}
								className="flex-1 @[640px]:flex-none @[640px]:w-full inline-flex items-center justify-center gap-1.5 rounded-[11px] @[640px]:rounded-[12px] bg-ios-blue hover:brightness-110 px-3.5 py-2 @[640px]:py-2.5 text-[12.5px] @[640px]:text-[13px] font-semibold text-white whitespace-nowrap active:scale-[0.98] transition-all disabled:opacity-45"
							>
								<Share
									aria-hidden="true"
									className="w-3.5 h-3.5 @[640px]:w-4 @[640px]:h-4 shrink-0"
								/>
								<span className="@[640px]:hidden">Share PNG</span>
								<span className="hidden @[640px]:inline">Share / Export PNG</span>
							</button>
							<div className="flex items-center gap-1.5 @[640px]:grid @[640px]:grid-cols-2 @[640px]:gap-2 shrink-0">
								<button
									type="button"
									onClick={handleDownloadDirect}
									disabled={!previewUrl}
									aria-label="Download"
									title="Download PNG"
									className="inline-flex items-center justify-center gap-1.5 rounded-[11px] bg-white/[0.09] hover:bg-white/[0.15] px-2.5 @[640px]:px-3 py-2 text-[11.5px] font-medium text-white/90 whitespace-nowrap active:scale-[0.98] transition-all disabled:opacity-45"
								>
									<Download aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
									<span className="hidden @[640px]:inline">Download</span>
								</button>
								<button
									type="button"
									onClick={handleSaveToLibrary}
									disabled={!previewUrl || actionBusy}
									aria-label="Save Copy"
									title="Save Copy to Photos"
									className="inline-flex items-center justify-center gap-1.5 rounded-[11px] bg-white/[0.09] hover:bg-white/[0.15] px-3 py-2 text-[11.5px] font-medium text-white/90 whitespace-nowrap active:scale-[0.98] transition-all disabled:opacity-45"
								>
									<FolderPlus aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
									<span className="@[640px]:hidden">Save</span>
									<span className="hidden @[640px]:inline">Save Copy</span>
								</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
