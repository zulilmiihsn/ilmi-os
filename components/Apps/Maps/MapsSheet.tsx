'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { triggerHaptic } from '@/utils/haptic';
import {
	Bookmark,
	Briefcase,
	ChevronRight,
	Clock,
	ExternalLink,
	Globe,
	House,
	LoaderCircle,
	Mail,
	MapPin,
	MessageCircle,
	Navigation,
	Search,
	Trash2,
	Users,
	X,
} from 'lucide-react';
import { formatIlmiAddress, type VisitorMapPin } from '@/utils/ilmiCloud/protocol';
import {
	CURATED_PLACES,
	FAVORITE_PLACES,
	estimateDriveMinutes,
	formatDistance,
	haversineKm,
	type MapPlace,
} from './mapMath';
import { isPlaceSaved, type SavedPlace } from './mapsStorage';

interface MapsSheetProps {
	darkMode: boolean;
	searchQuery: string;
	searchResults: MapPlace[];
	searching: boolean;
	searchError: string | null;
	storageError: string | null;
	savedPlaces: SavedPlace[];
	recentPlaces: SavedPlace[];
	selectedPlace: MapPlace | null;
	visitorPins: readonly VisitorMapPin[];
	onlineHandles: ReadonlySet<string>;
	myHandle: string;
	selectedVisitor: VisitorMapPin | null;
	checkInFeedback: { type: 'ok' | 'error'; text: string } | null;
	checkingIn: boolean;
	origin: { lat: number; lon: number };
	showDirections: boolean;
	onSearchChange: (value: string) => void;
	onSearchSubmit: (term: string) => void;
	onSelectPlace: (place: MapPlace) => void;
	onSelectVisitorPin: (pin: VisitorMapPin) => void;
	onClearVisitorPin: () => void;
	onCheckInAt: (
		cityLabel: string,
		note: string,
		lat: number,
		lon: number
	) => Promise<boolean | void> | boolean | void;
	onRemoveMyPin: () => void;
	onWorldView: () => void;
	onMessageVisitor: (address: string) => void;
	onMailVisitor: (address: string) => void;
	onToggleSavePlace: (place: MapPlace) => void;
	onClearRecents: () => void;
	onClearSelection: () => void;
	onToggleDirections: () => void;
}

export function MapsSheet({
	darkMode,
	searchQuery,
	searchResults,
	searching,
	searchError,
	storageError,
	savedPlaces,
	recentPlaces,
	selectedPlace,
	visitorPins,
	onlineHandles,
	myHandle,
	selectedVisitor,
	checkInFeedback,
	checkingIn,
	origin,
	showDirections,
	onSearchChange,
	onSearchSubmit,
	onSelectPlace,
	onSelectVisitorPin,
	onClearVisitorPin,
	onCheckInAt,
	onRemoveMyPin,
	onWorldView,
	onMessageVisitor,
	onMailVisitor,
	onToggleSavePlace,
	onClearRecents,
	onClearSelection,
	onToggleDirections,
}: MapsSheetProps) {
	const [collapsed, setCollapsed] = useState(true);
	const [isDraggingSheet, setIsDraggingSheet] = useState(false);
	const [showCheckInForm, setShowCheckInForm] = useState(false);
	const [checkInNote, setCheckInNote] = useState('');
	const sheetRef = useRef<HTMLDivElement>(null);
	const scrollBodyRef = useRef<HTMLDivElement>(null);
	const dragRafRef = useRef<number | null>(null);
	const pendingHeightRef = useRef<number | null>(null);
	const suppressGrabberClickRef = useRef(false);
	const sheetDragRef = useRef<{
		pointerId: number;
		startY: number;
		startHeight: number;
		collapsedH: number;
		expandedH: number;
		startTime: number;
		wasCollapsed: boolean;
		moved: boolean;
		fromBody: boolean;
	} | null>(null);

	useEffect(() => {
		return () => {
			if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
		};
	}, []);

	const isMobileSheetLayout = useCallback(() => {
		const appEl = sheetRef.current?.closest('.maps-app');
		// Matches Tailwind container breakpoint @2xl (42rem = 672px)
		return Boolean(appEl && appEl.clientWidth < 672);
	}, []);

	const scheduleSheetHeight = useCallback((heightPx: number) => {
		pendingHeightRef.current = heightPx;
		if (dragRafRef.current !== null) return;
		dragRafRef.current = requestAnimationFrame(() => {
			dragRafRef.current = null;
			const nextH = pendingHeightRef.current;
			pendingHeightRef.current = null;
			if (nextH !== null && sheetRef.current) {
				sheetRef.current.style.transition = 'none';
				sheetRef.current.style.height = `${Math.round(nextH)}px`;
				sheetRef.current.style.maxHeight = `${Math.round(nextH)}px`;
			}
		});
	}, []);

	const clearDragInlineHeight = useCallback(() => {
		if (dragRafRef.current !== null) {
			cancelAnimationFrame(dragRafRef.current);
			dragRafRef.current = null;
		}
		pendingHeightRef.current = null;
		if (sheetRef.current) {
			sheetRef.current.style.transition = '';
			sheetRef.current.style.height = '';
			sheetRef.current.style.maxHeight = '';
		}
	}, []);

	const beginSheetDrag = useCallback(
		(e: React.PointerEvent, fromBody: boolean) => {
			if (e.button !== 0 || !isMobileSheetLayout() || !sheetRef.current) return;
			const appEl = sheetRef.current.closest('.maps-app');
			const viewportH = appEl ? appEl.clientHeight : window.innerHeight;
			const collapsedH = 112;
			const expandedH = Math.max(260, Math.round(viewportH * 0.64));
			const startHeight = sheetRef.current.getBoundingClientRect().height || collapsedH;

			sheetDragRef.current = {
				pointerId: e.pointerId,
				startY: e.clientY,
				startHeight,
				collapsedH,
				expandedH,
				startTime: Date.now(),
				wasCollapsed: collapsed,
				moved: false,
				fromBody,
			};
		},
		[collapsed, isMobileSheetLayout]
	);

	const moveSheetDrag = useCallback(
		(e: React.PointerEvent) => {
			const rec = sheetDragRef.current;
			if (!rec || rec.pointerId !== e.pointerId) return;
			const deltaY = rec.startY - e.clientY; // Positive = dragging UP

			if (!rec.moved) {
				if (Math.abs(deltaY) < 6) return;
				// From scroll body: only hijack downward drag when list is already at top
				if (rec.fromBody) {
					const scrollTop = scrollBodyRef.current?.scrollTop ?? 0;
					if (deltaY > 0 || scrollTop > 1) {
						sheetDragRef.current = null;
						return;
					}
				}
				rec.moved = true;
				suppressGrabberClickRef.current = true;
				setIsDraggingSheet(true);
				try {
					(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
				} catch {}
			}

			const rawH = rec.startHeight + deltaY;
			let clampedH = rawH;
			if (rawH < rec.collapsedH) {
				clampedH = rec.collapsedH - (rec.collapsedH - rawH) * 0.22;
			} else if (rawH > rec.expandedH) {
				clampedH = rec.expandedH + (rawH - rec.expandedH) * 0.22;
			}
			scheduleSheetHeight(Math.max(84, clampedH));
		},
		[scheduleSheetHeight]
	);

	const endSheetDrag = useCallback(
		(e: React.PointerEvent, cancelled = false) => {
			const rec = sheetDragRef.current;
			if (!rec || rec.pointerId !== e.pointerId) return;
			sheetDragRef.current = null;

			if (!rec.moved) return;
			try {
				(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
			} catch {}

			const deltaY = rec.startY - e.clientY; // Positive = dragged UP
			const elapsed = Math.max(1, Date.now() - rec.startTime);
			const velocity = deltaY / elapsed;
			let nextCollapsed = rec.wasCollapsed;
			if (!cancelled) {
				if (rec.wasCollapsed && (deltaY > 36 || (deltaY > 14 && velocity > 0.28))) {
					nextCollapsed = false;
				} else if (!rec.wasCollapsed && (deltaY < -36 || (deltaY < -14 && velocity < -0.28))) {
					nextCollapsed = true;
				}
			}

			clearDragInlineHeight();
			setIsDraggingSheet(false);
			if (nextCollapsed !== rec.wasCollapsed) {
				triggerHaptic('light');
				setCollapsed(nextCollapsed);
			}
			setTimeout(() => {
				suppressGrabberClickRef.current = false;
			}, 60);
		},
		[clearDragInlineHeight]
	);

	useEffect(() => {
		if (selectedPlace || selectedVisitor || searchResults.length > 0) {
			setCollapsed(false);
		}
	}, [selectedPlace, selectedVisitor, searchResults.length]);

	const q = searchQuery.trim().toLowerCase();
	const filteredFavorites = FAVORITE_PLACES.filter(
		f => !q || f.place.name.toLowerCase().includes(q) || f.place.subtitle.toLowerCase().includes(q)
	);
	const filteredSaved = savedPlaces.filter(
		p => !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
	);
	const filteredRecents = recentPlaces.filter(
		p => !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
	);
	const filteredCurated = CURATED_PLACES.filter(
		p => !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
	);

	const distanceKm = selectedPlace
		? haversineKm(origin.lat, origin.lon, selectedPlace.lat, selectedPlace.lon)
		: null;
	const selectedIsSaved = selectedPlace ? isPlaceSaved(savedPlaces, selectedPlace.id) : false;

	const cardClass = darkMode
		? 'rounded-[16px] overflow-hidden bg-[#2c2c2e]/85 border border-white/[0.08] shadow-[0_2px_12px_rgba(0,0,0,0.28)]'
		: 'rounded-[16px] overflow-hidden bg-white/92 border border-white/80 shadow-[0_2px_10px_rgba(0,0,0,0.05)]';
	const dividerClass = darkMode ? 'divide-y divide-[#38383a]' : 'divide-y divide-[#c6c6c8]/45';
	const sectionHeadingClass = darkMode
		? 'text-[15px] font-bold tracking-tight text-white/90 px-1'
		: 'text-[15px] font-bold tracking-tight text-black/85 px-1';

	return (
		<div className="absolute bottom-0 left-0 right-0 @2xl:top-4 @2xl:left-4 @2xl:bottom-4 @2xl:right-auto @2xl:w-[320px] z-20 pointer-events-none flex flex-col justify-end @2xl:justify-start">
			<div
				ref={sheetRef}
				className={`pointer-events-auto flex flex-col min-h-0 overflow-hidden backdrop-blur-2xl border-t @2xl:border transition-[height,max-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] w-full rounded-t-[28px] @2xl:rounded-[22px] ${
					collapsed && !isDraggingSheet
						? 'max-h-[120px] @2xl:max-h-full'
						: 'max-h-[64vh] @2xl:max-h-full'
				} ${
					darkMode
						? 'bg-[#1c1c1e]/84 border-white/18 text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.22),0_-12px_38px_rgba(0,0,0,0.5)]'
						: 'bg-[#f2f2f7]/82 border-white/85 text-black shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_-10px_36px_rgba(0,0,0,0.15)]'
				}`}
			>
				{/* Pinned header (grabber + search capsule) supports drag/slide on iOS and keeps scrollbars below rounded top corners */}
				<div
					onPointerDown={e => beginSheetDrag(e, false)}
					onPointerMove={moveSheetDrag}
					onPointerUp={e => endSheetDrag(e, false)}
					onPointerCancel={e => endSheetDrag(e, true)}
					className={`shrink-0 touch-none @2xl:touch-auto pt-2 @2xl:pt-3 px-4 ${
						collapsed && !isDraggingSheet
							? 'pb-[max(env(safe-area-inset-bottom),1.5rem)] @2xl:pb-3'
							: 'pb-3'
					}`}
				>
					{/* Interactive Drag Grabber (narrow / mobile layout) */}
					<button
						type="button"
						onClick={() => {
							if (suppressGrabberClickRef.current) return;
							triggerHaptic('light');
							setCollapsed(prev => !prev);
						}}
						aria-label={collapsed ? 'Expand maps sheet' : 'Collapse maps sheet'}
						aria-expanded={!collapsed}
						className="w-full py-1.5 mb-1.5 flex items-center justify-center @2xl:hidden cursor-grab active:cursor-grabbing active:opacity-60"
					>
						<span className="w-9 h-1 bg-black/20 dark:bg-white/25 rounded-full block" />
					</button>

					{/* iOS 26 Liquid Glass Search Capsule */}
					<form
						onSubmit={e => {
							e.preventDefault();
							setCollapsed(false);
							if (searchQuery.trim()) onSearchSubmit(searchQuery);
						}}
						className="flex items-center gap-2"
					>
						<div
							className={`flex-1 flex items-center rounded-full px-3.5 h-11 @2xl:h-9 border transition-all ${
								darkMode
									? 'bg-white/[0.12] border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
									: 'bg-white/90 border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_8px_rgba(0,0,0,0.06)]'
							}`}
						>
							<Search aria-hidden="true" size={16} className="text-[#8e8e93] mr-2 shrink-0" />
							<input
								id="maps-search-input"
								name="maps-search-input"
								type="search"
								className="flex-1 bg-transparent border-none outline-none text-[16px] @2xl:text-sm placeholder-[#8e8e93] min-w-0 appearance-none [&::-webkit-search-cancel-button]:hidden"
								placeholder="Search Maps"
								aria-label="Search Maps"
								value={searchQuery}
								onFocus={() => setCollapsed(false)}
								onChange={e => onSearchChange(e.target.value)}
							/>
							{searching ? (
								<LoaderCircle
									aria-hidden="true"
									size={14}
									className="text-ios-blue animate-spin ml-2"
								/>
							) : (
								searchQuery && (
									<button
										type="button"
										onClick={() => onSearchChange('')}
										aria-label="Clear map search"
										className="text-gray-500 dark:text-gray-400 ml-2"
									>
										<X aria-hidden="true" size={14} />
									</button>
								)
							)}
						</div>
					</form>
				</div>

				<div
					ref={scrollBodyRef}
					onPointerDown={e => beginSheetDrag(e, true)}
					onPointerMove={moveSheetDrag}
					onPointerUp={e => endSheetDrag(e, false)}
					onPointerCancel={e => endSheetDrag(e, true)}
					className={`flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 pb-[max(env(safe-area-inset-bottom),2rem)] @2xl:pb-1 @2xl:mb-3 ${
						collapsed && !isDraggingSheet ? 'hidden @2xl:block' : ''
					}`}
				>
					{storageError && (
						<div
							role="alert"
							className="mb-3 px-3 py-2 text-xs rounded-xl bg-red-500/15 text-red-600 dark:text-red-400"
						>
							{storageError}
						</div>
					)}

					{checkInFeedback && (
						<div
							role={checkInFeedback.type === 'error' ? 'alert' : 'status'}
							className={`mb-3 px-3 py-2 text-xs rounded-xl ${
								checkInFeedback.type === 'error'
									? 'bg-red-500/15 text-red-600 dark:text-red-400'
									: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
							}`}
						>
							{checkInFeedback.text}
						</div>
					)}

					{/* Selected Visitor Pin Detail Card */}
					{selectedVisitor && (
						<div className="mb-3 p-3 rounded-2xl bg-ios-blue/10 dark:bg-ios-blue/15 border border-ios-blue/25 space-y-2.5">
							<div className="flex items-start justify-between gap-2">
								<div className="min-w-0">
									<div className="flex items-center gap-1.5">
										<span
											aria-hidden="true"
											className={`w-2 h-2 rounded-full shrink-0 ${
												onlineHandles.has(selectedVisitor.ownerHandle.toLowerCase())
													? 'bg-ios-green'
													: 'bg-[#8e8e93]'
											}`}
										/>
										<h2 className="text-sm font-semibold truncate">{selectedVisitor.ownerName}</h2>
									</div>
									<p className="text-[11px] font-mono text-gray-600 dark:text-gray-300 truncate">
										{formatIlmiAddress(selectedVisitor.ownerHandle)} · {selectedVisitor.cityLabel}
									</p>
									{selectedVisitor.note && (
										<p className="mt-1 text-xs leading-snug text-black/85 dark:text-white/90 break-words">
											“{selectedVisitor.note}”
										</p>
									)}
									<p className="text-[10px] text-ios-blue font-medium mt-1 tabular-nums">
										{formatDistance(
											haversineKm(origin.lat, origin.lon, selectedVisitor.lat, selectedVisitor.lon)
										)}{' '}
										away · Approx. city area
									</p>
								</div>
								<button
									type="button"
									onClick={onClearVisitorPin}
									aria-label="Close visitor pin"
									className="w-7 h-7 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center shrink-0"
								>
									<X aria-hidden="true" size={13} />
								</button>
							</div>
							<div className="flex items-center gap-2">
								{selectedVisitor.ownerHandle.toLowerCase() === myHandle.toLowerCase() ? (
									<button
										type="button"
										onClick={onRemoveMyPin}
										className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-red-500/15 text-ios-red flex items-center justify-center gap-1.5 active:scale-95 transition-all"
									>
										<Trash2 aria-hidden="true" size={13} />
										<span>Remove My Pin</span>
									</button>
								) : (
									<>
										<button
											type="button"
											onClick={() =>
												onMessageVisitor(formatIlmiAddress(selectedVisitor.ownerHandle))
											}
											className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-ios-blue text-white flex items-center justify-center gap-1.5 active:scale-95 transition-all"
										>
											<MessageCircle aria-hidden="true" size={13} />
											<span>Message</span>
										</button>
										<button
											type="button"
											onClick={() => onMailVisitor(formatIlmiAddress(selectedVisitor.ownerHandle))}
											className="flex-1 py-2 px-3 rounded-xl text-xs font-medium bg-black/10 dark:bg-white/15 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
										>
											<Mail aria-hidden="true" size={13} />
											<span>Mail</span>
										</button>
									</>
								)}
							</div>
						</div>
					)}

					{/* Place Detail Card */}
					{selectedPlace && (
						<div className={`mb-4 p-3.5 space-y-2.5 ${cardClass}`}>
							<div className="flex items-start justify-between gap-2">
								<div className="min-w-0">
									<h2 className="text-sm font-semibold truncate">{selectedPlace.name}</h2>
									<p className="text-xs text-gray-500 dark:text-gray-400 truncate">
										{selectedPlace.category} · {selectedPlace.subtitle}
									</p>
									{distanceKm !== null && (
										<p className="text-[11px] text-ios-blue font-medium mt-0.5 tabular-nums">
											{formatDistance(distanceKm)} · ~{estimateDriveMinutes(distanceKm)} min drive
										</p>
									)}
								</div>
								<button
									type="button"
									onClick={onClearSelection}
									aria-label="Close place details"
									className="w-7 h-7 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center shrink-0"
								>
									<X aria-hidden="true" size={13} />
								</button>
							</div>
							<div className="flex items-center gap-2">
								<button
									type="button"
									onClick={onToggleDirections}
									className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
										showDirections ? 'bg-ios-green text-white' : 'bg-ios-blue text-white'
									}`}
								>
									<Navigation aria-hidden="true" size={13} />
									{showDirections ? 'Clear Route' : 'Directions'}
								</button>
								<button
									type="button"
									onClick={() => onToggleSavePlace(selectedPlace)}
									aria-pressed={selectedIsSaved}
									aria-label={
										selectedIsSaved
											? `Remove ${selectedPlace.name} from Favorites`
											: `Save ${selectedPlace.name} to Favorites`
									}
									className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center gap-1 active:scale-95 transition-all ${
										selectedIsSaved
											? 'bg-ios-orange/15 text-ios-orange'
											: 'bg-black/10 dark:bg-white/15'
									}`}
								>
									<Bookmark
										aria-hidden="true"
										size={12}
										fill={selectedIsSaved ? 'currentColor' : 'none'}
									/>
									{selectedIsSaved ? 'Saved' : 'Save'}
								</button>
								<a
									href={`https://maps.apple.com/?ll=${selectedPlace.lat},${selectedPlace.lon}&q=${encodeURIComponent(selectedPlace.name)}`}
									target="_blank"
									rel="noopener noreferrer"
									aria-label="Open in Apple Maps"
									className="py-2 px-3 rounded-xl text-xs font-medium bg-black/10 dark:bg-white/15 flex items-center gap-1 active:scale-95 transition-all"
								>
									<ExternalLink aria-hidden="true" size={12} />
									Open
								</a>
							</div>
							<div className="pt-1 border-t border-black/5 dark:border-white/10">
								{showCheckInForm ? (
									<form
										onSubmit={e => {
											e.preventDefault();
											if (checkingIn) return;
											const { name, lat, lon } = selectedPlace;
											const note = checkInNote;
											void (async () => {
												try {
													const ok = await onCheckInAt(name, note, lat, lon);
													if (ok !== false) {
														setCheckInNote('');
														setShowCheckInForm(false);
													}
												} catch {
													// Preserve check-in draft on failure.
												}
											})();
										}}
										className="space-y-1.5"
									>
										<div className="flex items-center gap-1.5">
											<input
												type="text"
												maxLength={100}
												value={checkInNote}
												onChange={e => setCheckInNote(e.target.value)}
												placeholder={`Note from ${selectedPlace.name} (optional)`}
												aria-label="Check-in note"
												autoFocus
												className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-xs outline-none focus:ring-1 focus:ring-ios-blue min-w-0"
											/>
											<button
												type="submit"
												disabled={checkingIn}
												className="px-3 py-1.5 rounded-lg bg-ios-blue text-white text-xs font-semibold active:scale-95 disabled:opacity-50 shrink-0"
											>
												{checkingIn ? '...' : 'Pin'}
											</button>
										</div>
										<p className="text-[10px] text-gray-500 dark:text-gray-400">
											Privacy: coordinates are rounded to ~1 km city area.
										</p>
									</form>
								) : (
									<button
										type="button"
										onClick={() => setShowCheckInForm(true)}
										className="w-full py-1.5 px-2.5 rounded-xl text-xs font-medium text-ios-blue hover:bg-ios-blue/10 flex items-center justify-center gap-1.5 transition-colors active:scale-98"
									>
										<MapPin aria-hidden="true" size={12} />
										<span>Check In Here as Visitor Pin</span>
									</button>
								)}
							</div>
						</div>
					)}

					{/* Live Search Results */}
					{searchResults.length > 0 && (
						<div className="mb-4 space-y-2">
							<h3 className={sectionHeadingClass}>Search Results</h3>
							<div className={`${cardClass} ${dividerClass}`}>
								{searchResults.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] active:bg-black/[0.06] dark:active:bg-white/[0.08] flex items-center gap-3 transition-colors"
									>
										<span className="w-8 h-8 rounded-full bg-ios-red/15 text-ios-red flex items-center justify-center shrink-0">
											<MapPin aria-hidden="true" size={15} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-[14px] font-semibold truncate">{place.name}</span>
											<span className="block text-[12px] text-[#8e8e93] truncate">
												{place.subtitle}
											</span>
										</span>
										<ChevronRight
											aria-hidden="true"
											size={15}
											className="text-[#c7c7cc] dark:text-[#545458] shrink-0"
										/>
									</button>
								))}
							</div>
						</div>
					)}
					{searchError && <p className="text-xs text-[#8e8e93] mb-3 px-1">{searchError}</p>}

					{/* Favorites (Authentic Apple Maps icon-above-label tiles inside elevated card) */}
					{(filteredFavorites.length > 0 || filteredSaved.length > 0) && (
						<div className="space-y-2 mb-4">
							<h3 className={sectionHeadingClass}>Favorites</h3>
							<div className={`${cardClass} ${dividerClass}`}>
								{filteredFavorites.length > 0 && (
									<div className="px-3 py-3.5 grid grid-cols-4 gap-2">
										{filteredFavorites.map(({ kind, place }) => (
											<button
												key={place.id}
												type="button"
												onClick={() => onSelectPlace(place)}
												aria-label={`Show ${place.name} on map`}
												className="flex flex-col items-center text-center gap-1.5 group active:scale-95 transition-transform"
											>
												<span
													className={`w-12 h-12 rounded-full text-white flex items-center justify-center shadow-md ${
														kind === 'home'
															? 'bg-gradient-to-b from-[#3395ff] to-[#007aff] shadow-[#007aff]/25'
															: 'bg-gradient-to-b from-[#ffab2e] to-[#ff9500] shadow-[#ff9500]/25'
													}`}
												>
													{kind === 'home' ? (
														<House aria-hidden="true" size={20} strokeWidth={2.1} />
													) : (
														<Briefcase aria-hidden="true" size={19} strokeWidth={2.1} />
													)}
												</span>
												<span className="min-w-0 w-full">
													<span className="block text-[12px] font-semibold leading-tight truncate">
														{place.name}
													</span>
													<span className="block text-[11px] text-[#8e8e93] leading-tight truncate mt-0.5 tabular-nums">
														{estimateDriveMinutes(
															haversineKm(origin.lat, origin.lon, place.lat, place.lon)
														)}{' '}
														min
													</span>
												</span>
											</button>
										))}
									</div>
								)}
								{filteredSaved.length > 0 && (
									<div className={dividerClass}>
										{filteredSaved.map(place => (
											<button
												key={place.id}
												type="button"
												onClick={() => onSelectPlace(place)}
												aria-label={`Show saved place ${place.name} on map`}
												className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] active:bg-black/[0.06] dark:active:bg-white/[0.08] flex items-center gap-3 transition-colors"
											>
												<span className="w-8 h-8 rounded-full bg-ios-orange/15 text-ios-orange flex items-center justify-center shrink-0">
													<Bookmark aria-hidden="true" size={14} fill="currentColor" />
												</span>
												<span className="min-w-0 flex-1">
													<span className="block text-[14px] font-semibold truncate">
														{place.name}
													</span>
													<span className="block text-[12px] text-[#8e8e93] truncate">
														{place.subtitle}
													</span>
												</span>
												<ChevronRight
													aria-hidden="true"
													size={15}
													className="text-[#c7c7cc] dark:text-[#545458] shrink-0"
												/>
											</button>
										))}
									</div>
								)}
							</div>
						</div>
					)}

					{/* Recent Searches */}
					{filteredRecents.length > 0 && (
						<div className="space-y-2 mb-4">
							<div className="flex items-center justify-between px-1">
								<h3 className="text-[15px] font-bold tracking-tight text-black/85 dark:text-white/90">
									Recents
								</h3>
								<button
									type="button"
									onClick={onClearRecents}
									aria-label="Clear recent places"
									className="text-[13px] font-medium text-ios-blue active:opacity-60 transition-opacity"
								>
									Clear
								</button>
							</div>
							<div className={`${cardClass} ${dividerClass}`}>
								{filteredRecents.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] active:bg-black/[0.06] dark:active:bg-white/[0.08] flex items-center gap-3 transition-colors"
									>
										<span className="w-8 h-8 rounded-full bg-[#767680]/14 dark:bg-white/10 text-[#8e8e93] flex items-center justify-center shrink-0">
											<Clock aria-hidden="true" size={15} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-[14px] font-semibold truncate">{place.name}</span>
											<span className="block text-[12px] text-[#8e8e93] truncate">
												{place.subtitle}
											</span>
										</span>
										<ChevronRight
											aria-hidden="true"
											size={15}
											className="text-[#c7c7cc] dark:text-[#545458] shrink-0"
										/>
									</button>
								))}
							</div>
						</div>
					)}

					{/* Live Visitor Check-Ins Section */}
					<div className="mb-4 space-y-2">
						<div className="flex items-center justify-between px-1">
							<h3 className="text-[15px] font-bold tracking-tight text-black/85 dark:text-white/90 inline-flex items-center gap-1.5">
								<Users aria-hidden="true" size={14} className="text-ios-blue" />
								<span>Visitors ({visitorPins.length})</span>
							</h3>
							<button
								type="button"
								onClick={onWorldView}
								aria-label="World view"
								className="inline-flex items-center gap-1 text-[13px] font-medium text-ios-blue active:opacity-60 transition-opacity"
							>
								<Globe aria-hidden="true" size={13} />
								<span>World View</span>
							</button>
						</div>
						<div className={`${cardClass} px-3.5 py-3`}>
							{visitorPins.length === 0 ? (
								<p className="text-[12px] leading-snug text-[#8e8e93]">
									Search any city and tap Check In Here to drop your visitor pin on the map.
								</p>
							) : (
								<div className="flex items-center gap-1.5 flex-wrap">
									{visitorPins.slice(0, 10).map(pin => (
										<button
											key={pin.ownerHandle}
											type="button"
											onClick={() => onSelectVisitorPin(pin)}
											className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-black/[0.05] dark:bg-white/10 hover:bg-ios-blue/15 hover:text-ios-blue active:scale-95 transition-all"
										>
											<span
												aria-hidden="true"
												className={`w-1.5 h-1.5 rounded-full ${
													onlineHandles.has(pin.ownerHandle.toLowerCase())
														? 'bg-ios-green'
														: 'bg-[#8e8e93]/60'
												}`}
											/>
											<span>@{pin.ownerHandle}</span>
											<span className="opacity-65 truncate max-w-[80px]">{pin.cityLabel}</span>
										</button>
									))}
								</div>
							)}
						</div>
					</div>

					{/* Curated Guides */}
					{filteredCurated.length > 0 && (
						<div className="space-y-2">
							<h3 className={sectionHeadingClass}>Explore Guides</h3>
							<div className={`${cardClass} ${dividerClass}`}>
								{filteredCurated.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] active:bg-black/[0.06] dark:active:bg-white/[0.08] flex items-center gap-3 transition-colors"
									>
										<span className="w-8 h-8 rounded-full bg-ios-blue/15 text-ios-blue flex items-center justify-center shrink-0">
											<MapPin aria-hidden="true" size={15} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-[14px] font-semibold truncate">{place.name}</span>
											<span className="block text-[12px] text-[#8e8e93] truncate">
												{place.subtitle}
											</span>
										</span>
										<ChevronRight
											aria-hidden="true"
											size={15}
											className="text-[#c7c7cc] dark:text-[#545458] shrink-0"
										/>
									</button>
								))}
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
