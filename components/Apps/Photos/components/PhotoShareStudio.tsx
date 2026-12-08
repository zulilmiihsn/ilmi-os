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
	LOCK_CLOCK_COLORS,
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
	type StoryFrameStyle,
} from '../socialStudioUtils';

type StudioTab = 'lockscreen' | 'story' | 'sticker';

interface PhotoShareStudioProps {
	sourceUrl: string;
	photoTitle?: string;
	onClose: () => void;
	onSavedToLibrary?: (message: string) => void;
}

const CLOCK_FONTS: { id: LockClockFont; label: string }[] = [
	{ id: 'classic', label: 'Classic' },
	{ id: 'bold', label: 'Bold' },
	{ id: 'editorial', label: 'Serif' },
	{ id: 'mono', label: 'Mono' },
];

const NOTIF_APPS: { id: LockNotifApp; icon: string }[] = [
	{ id: 'Messages', icon: '/media/Message.webp' },
	{ id: 'Mail', icon: '/media/Mail.webp' },
	{ id: 'Calendar', icon: '/media/Calendar.webp' },
	{ id: 'Flappy iLmi', icon: '/media/Flappy.svg?v=2' },
];

const STORY_STYLES: { id: StoryFrameStyle; label: string }[] = [
	{ id: 'iphone', label: 'iPhone Frame' },
	{ id: 'story', label: 'IG Story' },
	{ id: 'polaroid', label: 'Polaroid' },
	{ id: 'receipt', label: 'Receipt' },
];

const STICKER_SHAPES: { id: StickerShape; label: string }[] = [
	{ id: 'rounded', label: 'Squircle' },
	{ id: 'circle', label: 'Circle' },
	{ id: 'heart', label: 'Heart' },
	{ id: 'star', label: 'Star' },
	{ id: 'stamp', label: 'Stamp' },
];

const STICKER_EFFECTS: { id: StickerEffect; label: string }[] = [
	{ id: 'classic', label: 'Original' },
	{ id: 'puffy', label: 'Puffy' },
	{ id: 'foil', label: 'Shiny' },
	{ id: 'outline', label: 'Outline' },
];

/** Authentic Apple iOS UISwitch control (replaces browser-native checkbox). */
function IosSwitch({
	checked,
	onChange,
	label,
}: {
	checked: boolean;
	onChange: (next: boolean) => void;
	label: string;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-label={label}
			onClick={() => {
				triggerHaptic('light');
				onChange(!checked);
			}}
			className={`relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue ${
				checked ? 'bg-ios-green' : 'bg-white/20'
			}`}
		>
			<span
				aria-hidden="true"
				className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
					checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
				}`}
			/>
		</button>
	);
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

	const initialClock = formatDefaultLockTime();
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
	const [storyStyle, setStoryStyle] = useState<StoryFrameStyle>('iphone');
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
		storyCaption,
		showDate,
		showWatermark,
		stickerShape,
		stickerEffect,
		stickerLabel,
	]);

	const exportFilename =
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
				exportFilename,
				photoTitle || 'Created on iLmi OS'
			);
			if (outcome === 'shared') {
				setToast('Opened Share Sheet.');
			} else if (outcome === 'downloaded') {
				setToast('Saved PNG to device.');
			}
		} finally {
			setActionBusy(false);
		}
	};

	const handleDownloadDirect = () => {
		if (!previewUrl) return;
		triggerHaptic('light');
		const link = document.createElement('a');
		link.href = previewUrl;
		link.download = exportFilename;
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

	return (
		<div
			ref={rootRef}
			role="dialog"
			aria-modal="true"
			aria-label="iOS Share Studio"
			onClick={e => e.stopPropagation()}
			className={`@container ${closing ? 'motion-smooth-sheet-exit pointer-events-none' : 'motion-smooth-sheet'} absolute inset-0 z-60 flex flex-col bg-[#000000]/92 backdrop-blur-2xl text-white overflow-hidden font-sans`}
		>
			{/* Authentic macOS / iOS Sheet Toolbar (2-row on mobile/narrow, single-row on desktop) */}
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
					className="grid grid-cols-3 @[640px]:inline-flex items-center p-[2px] rounded-[9px] bg-white/[0.08] border border-white/[0.08] text-[11.5px] font-medium @[640px]:order-2"
				>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'lockscreen'}
						onClick={() => {
							triggerHaptic('light');
							setTab('lockscreen');
						}}
						className={`inline-flex items-center justify-center gap-1.5 px-2.5 @[640px]:px-3 py-1.5 @[640px]:py-1 rounded-[7px] whitespace-nowrap transition-all ${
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
						className={`inline-flex items-center justify-center gap-1.5 px-2.5 @[640px]:px-3 py-1.5 @[640px]:py-1 rounded-[7px] whitespace-nowrap transition-all ${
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
						className={`inline-flex items-center justify-center gap-1.5 px-2.5 @[640px]:px-3 py-1.5 @[640px]:py-1 rounded-[7px] whitespace-nowrap transition-all ${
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
											width: 'min(100cqw, 100cqh, 300px)',
											height: 'min(100cqw, 100cqh, 300px)',
										}
									: tab === 'lockscreen'
										? {
												width: `min(100cqw, calc(min(100cqh, 560px) * ${LOCK_WIDTH} / ${LOCK_HEIGHT}))`,
												height: `min(100cqh, 560px, calc(100cqw * ${LOCK_HEIGHT} / ${LOCK_WIDTH}))`,
											}
										: {
												width: `min(100cqw, calc(min(100cqh, 540px) * ${STORY_WIDTH} / ${STORY_HEIGHT}))`,
												height: `min(100cqh, 540px, calc(100cqw * ${STORY_HEIGHT} / ${STORY_WIDTH}))`,
											}
							}
							className={`relative flex items-center justify-center overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.68)] transition-[width,height,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
								tab === 'sticker'
									? 'rounded-[24px] ring-1 ring-white/12 bg-[conic-gradient(#26262a_90deg,#18181b_90deg_180deg,#26262a_180deg_270deg,#18181b_270deg)] [background-size:20px_20px]'
									: tab === 'lockscreen'
										? 'rounded-[30px] ring-[1.5px] ring-white/18 bg-black'
										: 'rounded-[22px] ring-1 ring-white/14 bg-black'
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

				{/* Authentic iOS Grouped Inset Inspector Sidebar */}
				<div className="w-full @[640px]:w-[296px] shrink-0 border-t @[640px]:border-t-0 @[640px]:border-l border-white/10 bg-[#141416] flex flex-col max-h-[50%] @[640px]:max-h-none">
					<div
						key={tab}
						className="motion-fast-enter flex-1 overflow-y-auto p-3 space-y-2.5 text-xs"
					>
						{tab === 'lockscreen' && (
							<>
								{/* Clock Section */}
								<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
									<div className="p-3 space-y-2">
										<p className="text-[11px] font-medium text-white/55">Font</p>
										<div className="grid grid-cols-4 gap-1 p-0.5 rounded-[9px] bg-black/35">
											{CLOCK_FONTS.map(f => (
												<button
													key={f.id}
													type="button"
													onClick={() => setClockFont(f.id)}
													className={`py-1 rounded-[7px] text-[11px] font-medium transition-all ${
														clockFont === f.id
															? 'bg-[#3a3a3c] text-white shadow-xs'
															: 'text-white/65 hover:text-white'
													}`}
												>
													{f.label}
												</button>
											))}
										</div>
									</div>

									<div className="px-3 py-2.5 flex items-center justify-between gap-2">
										<span className="text-[12px] text-white/85">Color</span>
										<div className="flex items-center gap-2">
											{LOCK_CLOCK_COLORS.map(c => (
												<button
													key={c.id}
													type="button"
													onClick={() => setClockColor(c.value)}
													aria-label={c.label}
													aria-pressed={clockColor === c.value}
													className={`w-5 h-5 rounded-full transition-transform ${
														clockColor === c.value
															? 'scale-115 ring-2 ring-ios-blue ring-offset-2 ring-offset-[#1c1c1e]'
															: 'ring-1 ring-white/25'
													}`}
													style={{ backgroundColor: c.value }}
												/>
											))}
										</div>
									</div>

									<label className="px-3 py-2 flex items-center justify-between gap-2">
										<span className="text-[12px] text-white/85 shrink-0">Time</span>
										<input
											type="text"
											maxLength={8}
											value={timeText}
											onChange={e => setTimeText(e.target.value)}
											className="w-24 text-right bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 outline-none focus:text-white tabular-nums"
										/>
									</label>

									<label className="px-3 py-2 flex items-center justify-between gap-2">
										<span className="text-[12px] text-white/85 shrink-0">Date</span>
										<input
											type="text"
											maxLength={32}
											value={dateText}
											onChange={e => setDateText(e.target.value)}
											className="flex-1 min-w-0 text-right bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 outline-none focus:text-white"
										/>
									</label>
								</div>

								{/* Notification Section (smooth accordion collapse/expand) */}
								<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] overflow-hidden">
									<div className="px-3 py-2.5 flex items-center justify-between">
										<span className="text-[12px] font-medium text-white/90">Notification</span>
										<IosSwitch
											checked={showNotif}
											onChange={setShowNotif}
											label="Toggle Lock Screen notification"
										/>
									</div>

									<div
										aria-hidden={!showNotif}
										className="grid overflow-hidden"
										style={{
											gridTemplateRows: showNotif ? '1fr' : '0fr',
											opacity: showNotif ? 1 : 0,
											transition:
												'grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms cubic-bezier(0.22, 1, 0.36, 1)',
										}}
									>
										<div className="min-h-0 overflow-hidden divide-y divide-white/[0.07] border-t border-white/[0.07]">
											<div className="p-2.5 grid grid-cols-4 gap-1.5">
												{NOTIF_APPS.map(app => {
													const active = notifApp === app.id;
													return (
														<button
															key={app.id}
															type="button"
															tabIndex={showNotif ? 0 : -1}
															onClick={() => {
																triggerHaptic('light');
																setNotifApp(app.id);
																setNotifTitle(app.id);
															}}
															aria-pressed={active}
															className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-[10px] transition-all duration-180 ${
																active
																	? 'bg-white/14 ring-1 ring-white/25'
																	: 'bg-white/[0.03] hover:bg-white/[0.08]'
															}`}
														>
															{/* eslint-disable-next-line @next/next/no-img-element */}
															<img
																src={app.icon}
																alt=""
																className="w-6 h-6 rounded-[6px] object-cover"
															/>
															<span className="text-[10px] text-white/85 truncate w-full text-center">
																{app.id === 'Flappy iLmi' ? 'Flappy' : app.id}
															</span>
														</button>
													);
												})}
											</div>

											<div className="px-3 py-2 flex items-center gap-2">
												<input
													type="text"
													tabIndex={showNotif ? 0 : -1}
													maxLength={28}
													value={notifTitle}
													onChange={e => setNotifTitle(e.target.value)}
													placeholder="Title"
													aria-label="Notification title"
													className="flex-1 min-w-0 bg-transparent text-[16px] @[640px]:text-[12px] font-medium text-white placeholder:text-white/35 outline-none"
												/>
												<span className="h-3.5 w-[1px] bg-white/12" aria-hidden="true" />
												<input
													type="text"
													tabIndex={showNotif ? 0 : -1}
													maxLength={10}
													value={notifTime}
													onChange={e => setNotifTime(e.target.value)}
													placeholder="now"
													aria-label="Notification time"
													className="w-16 text-right bg-transparent text-[16px] @[640px]:text-[11.5px] text-white/60 placeholder:text-white/35 outline-none"
												/>
											</div>

											<div className="px-3 py-2">
												<input
													type="text"
													tabIndex={showNotif ? 0 : -1}
													maxLength={85}
													value={notifBody}
													onChange={e => setNotifBody(e.target.value)}
													placeholder="Notification message..."
													aria-label="Notification message"
													className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 placeholder:text-white/35 outline-none"
												/>
											</div>
										</div>
									</div>
								</div>
							</>
						)}

						{tab === 'story' && (
							<>
								<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] p-3 space-y-2">
									<p className="text-[11px] font-medium text-white/55">9:16 Frame</p>
									<div className="grid grid-cols-2 gap-1.5">
										{STORY_STYLES.map(s => (
											<button
												key={s.id}
												type="button"
												onClick={() => setStoryStyle(s.id)}
												className={`py-2 px-2.5 rounded-[10px] text-[11.5px] font-medium transition-all ${
													storyStyle === s.id
														? 'bg-[#3a3a3c] text-white ring-1 ring-white/25'
														: 'bg-white/[0.04] text-white/75 hover:bg-white/[0.09]'
												}`}
											>
												{s.label}
											</button>
										))}
									</div>
								</div>

								<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
									<label className="px-3 py-2.5 block space-y-1">
										<span className="text-[11px] font-medium text-white/55">Caption</span>
										<input
											type="text"
											maxLength={55}
											value={storyCaption}
											onChange={e => setStoryCaption(e.target.value)}
											placeholder="Add a caption..."
											className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white placeholder:text-white/35 outline-none"
										/>
									</label>
									<div className="px-3 py-2.5 flex items-center justify-between">
										<span className="text-[12px] text-white/90">Date Stamp</span>
										<IosSwitch checked={showDate} onChange={setShowDate} label="Show date stamp" />
									</div>
									<div className="px-3 py-2.5 flex items-center justify-between">
										<span className="text-[12px] text-white/90">iLmi OS Badge</span>
										<IosSwitch
											checked={showWatermark}
											onChange={setShowWatermark}
											label="Show iLmi OS badge"
										/>
									</div>
								</div>
							</>
						)}

						{tab === 'sticker' && (
							<>
								<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
									<div className="p-3 space-y-2">
										<p className="text-[11px] font-medium text-white/55">Cutout Shape</p>
										<div className="flex flex-wrap gap-1.5">
											{STICKER_SHAPES.map(sh => (
												<button
													key={sh.id}
													type="button"
													onClick={() => setStickerShape(sh.id)}
													className={`px-2.5 py-1.5 rounded-[9px] text-[11px] font-medium transition-all ${
														stickerShape === sh.id
															? 'bg-[#3a3a3c] text-white ring-1 ring-white/25'
															: 'bg-white/[0.04] text-white/75 hover:bg-white/[0.09]'
													}`}
												>
													{sh.label}
												</button>
											))}
										</div>
									</div>

									<div className="p-3 space-y-2">
										<p className="text-[11px] font-medium text-white/55">Effect</p>
										<div className="grid grid-cols-4 gap-1 p-0.5 rounded-[9px] bg-black/35">
											{STICKER_EFFECTS.map(ef => (
												<button
													key={ef.id}
													type="button"
													onClick={() => setStickerEffect(ef.id)}
													className={`py-1 rounded-[7px] text-[11px] font-medium transition-all ${
														stickerEffect === ef.id
															? 'bg-[#3a3a3c] text-white shadow-xs'
															: 'text-white/65 hover:text-white'
													}`}
												>
													{ef.label}
												</button>
											))}
										</div>
									</div>

									<label className="px-3 py-2.5 block space-y-1">
										<span className="text-[11px] font-medium text-white/55">Label (Optional)</span>
										<input
											type="text"
											maxLength={20}
											value={stickerLabel}
											onChange={e => setStickerLabel(e.target.value)}
											placeholder="e.g. POV, iLmi OS"
											className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white placeholder:text-white/35 outline-none"
										/>
									</label>
								</div>

								<p className="px-1 text-[11px] text-white/45 leading-relaxed">
									Transparent PNG with die-cut white border, ready for WhatsApp & IG Story stickers.
								</p>
							</>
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
