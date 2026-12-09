'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
	AlertCircle,
	Camera,
	ChevronLeft,
	ChevronRight,
	Globe,
	Image as ImageIcon,
	Plus,
	Search,
	Upload,
	X,
} from 'lucide-react';
import { useCloudStore } from '@/stores/cloud';
import { usePhotos } from './hooks/usePhotos';
import PhotosSidebar from './components/PhotosSidebar';
import PhotoGrid from './components/PhotoGrid';
import PhotoViewerModal from './components/PhotoViewerModal';
import SharedPhotosWall from './components/SharedPhotosWall';
import { triggerHaptic } from '@/utils/haptic';
import { nextTabBarCollapsed } from '@/utils/scrollCollapse';
import type { Album, ViewMode } from './types';

const VIEW_MODES: { id: ViewMode; label: string }[] = [
	{ id: 'years', label: 'Years' },
	{ id: 'months', label: 'Months' },
	{ id: 'days', label: 'Days' },
	{ id: 'all', label: 'All' },
];

const MOBILE_VIEW_MODES: { id: ViewMode; label: string }[] = [
	{ id: 'years', label: 'Years' },
	{ id: 'months', label: 'Months' },
	{ id: 'all', label: 'All' },
];

function AlbumCardsGrid({
	albums,
	onSelectAlbum,
}: {
	albums: Album[];
	onSelectAlbum: (album: Album) => void;
}) {
	return (
		<div className="grid grid-cols-2 @sm:grid-cols-3 @xl:grid-cols-4 gap-4 p-4">
			{albums.map(album => (
				<button
					key={album.id}
					type="button"
					onClick={() => onSelectAlbum(album)}
					className="text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue rounded-xl active:scale-[0.98] transition-transform"
				>
					<div className="aspect-square relative rounded-xl overflow-hidden bg-black/5 dark:bg-white/10 mb-2 flex items-center justify-center">
						{album.image ? (
							<Image
								src={album.image}
								alt={album.title}
								fill
								className="object-cover transition-transform duration-300 group-hover:scale-105"
								unoptimized
							/>
						) : (
							<ImageIcon aria-hidden="true" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
						)}
					</div>
					<p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
						{album.title}
					</p>
					<p className="text-[11px] text-gray-500 dark:text-gray-400">{album.count}</p>
				</button>
			))}
		</div>
	);
}

export default function Photos() {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const collectionsRef = useRef<HTMLElement>(null);
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
	const [pillCollapsed, setPillCollapsed] = useState(false);
	const [viewingCollections, setViewingCollections] = useState(false);
	const lastScrollTopRef = useRef(0);
	const handleLibraryScroll = useCallback((scrollTop: number) => {
		setPillCollapsed(prev => nextTabBarCollapsed(prev, scrollTop, lastScrollTopRef.current));
		lastScrollTopRef.current = scrollTop;
		const scroller = scrollContainerRef.current;
		const collectionsEl = collectionsRef.current;
		if (scroller && collectionsEl) {
			const scrollerRect = scroller.getBoundingClientRect();
			const collectionsRect = collectionsEl.getBoundingClientRect();
			setViewingCollections(collectionsRect.top < scrollerRect.bottom - 90);
		} else {
			setViewingCollections(false);
		}
	}, []);
	const {
		activeTab,
		setActiveTab,
		viewMode,
		setViewMode,
		selectedAlbum,
		setSelectedAlbum,
		selectedPhoto,
		setSelectedPhotoId,
		searchQuery,
		setSearchQuery,
		albums,
		currentDisplayPhotos,
		storageError,
		clearStorageError,
		isImporting,
		handleToggleFavorite,
		handleDeletePhoto,
		handleImportFiles,
		selectPrevPhoto,
		selectNextPhoto,
		hasPrevPhoto,
		hasNextPhoto,
	} = usePhotos();

	const sharedPhotos = useCloudStore(s => s.sharedPhotos);
	const cloudConfigured = useCloudStore(s => s.configured);
	const refreshSharedPhotos = useCloudStore(s => s.refreshSharedPhotos);

	useEffect(() => {
		if (cloudConfigured) {
			void refreshSharedPhotos();
		}
	}, [cloudConfigured, refreshSharedPhotos]);

	const title =
		selectedAlbum ??
		(activeTab === 'library'
			? 'Library'
			: activeTab === 'shared'
				? 'Shared Wall'
				: activeTab === 'foryou'
					? 'For You'
					: activeTab === 'albums'
						? 'Albums'
						: 'Search');

	const openMobileSearch = () => {
		triggerHaptic('light');
		setSelectedAlbum(null);
		setActiveTab('search');
		setMobileSearchOpen(true);
	};

	const closeMobileSearch = () => {
		triggerHaptic('light');
		setSearchQuery('');
		setMobileSearchOpen(false);
		setActiveTab('library');
	};

	const openCameraApp = () => {
		triggerHaptic('light');
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'camera' }));
	};

	const triggerImport = () => {
		fileInputRef.current?.click();
	};

	const showAlbumsOverview = activeTab === 'albums' && selectedAlbum === null;
	const showSharedWall = activeTab === 'shared' && selectedAlbum === null;
	const itemCountLabel = showSharedWall
		? `${sharedPhotos.length} Shared ${sharedPhotos.length === 1 ? 'Photo' : 'Photos'}`
		: showAlbumsOverview
			? `${albums.length} Albums`
			: `${currentDisplayPhotos.length} ${currentDisplayPhotos.length === 1 ? 'Photo' : 'Photos'}`;

	const emptyCopy = (() => {
		if (activeTab === 'search' && searchQuery.trim()) {
			return {
				title: 'No Results',
				description: `No photos matched "${searchQuery.trim()}". Try searching by date, "camera", or "favorite".`,
				showActions: false,
			};
		}
		if (selectedAlbum === 'Favorites' || activeTab === 'foryou') {
			return {
				title: 'No Favorites Yet',
				description: 'Tap the heart on any photo to add it to your Favorites.',
				showActions: false,
			};
		}
		if (selectedAlbum === 'Imports') {
			return {
				title: 'No Imported Photos',
				description: 'Import photos from your device to view them in this album.',
				showActions: true,
			};
		}
		return {
			title: 'No Photos',
			description: 'Take photos in Camera or import images from your device.',
			showActions: true,
		};
	})();

	const showingEmptyActions =
		!showAlbumsOverview && currentDisplayPhotos.length === 0 && emptyCopy.showActions;
	const mobileViewIndex = MOBILE_VIEW_MODES.findIndex(m => m.id === viewMode);

	return (
		<div className="photos @container w-full h-full relative overflow-hidden">
			<div className="w-full h-full flex relative overflow-hidden font-sans bg-white dark:bg-black @xl:bg-white @xl:dark:bg-[#1e1e20] text-black dark:text-white select-none transition-colors">
				<input
					ref={fileInputRef}
					type="file"
					accept="image/*"
					multiple
					className="hidden"
					aria-label="Import photos from device"
					onChange={e => {
						const files = e.target.files;
						if (files && files.length > 0) {
							void handleImportFiles(files);
						}
						e.target.value = '';
					}}
				/>

				{/* macOS Desktop Sidebar */}
				<PhotosSidebar
					activeTab={activeTab}
					setActiveTab={setActiveTab}
					selectedAlbum={selectedAlbum}
					setSelectedAlbum={setSelectedAlbum}
					albums={albums}
					sharedCount={sharedPhotos.length}
				/>

				{/* Main Content Area */}
				<div className="flex-1 flex flex-col overflow-hidden relative">
					{/* Top Bar Header */}
					<div className="pt-3 @xl:pt-5 px-4 pb-2.5 bg-white dark:bg-black @xl:bg-white @xl:dark:bg-[#1e1e20] shrink-0">
						{(selectedAlbum || showSharedWall) && (
							<button
								type="button"
								onClick={() => {
									setSelectedAlbum(null);
									if (showSharedWall) setActiveTab('library');
								}}
								className="@xl:hidden inline-flex items-center gap-0.5 text-ios-blue text-[15px] font-medium mb-1 -ml-1 active:opacity-60"
							>
								<ChevronLeft aria-hidden="true" className="w-5 h-5" />
								<span>Photos</span>
							</button>
						)}
						<div className="flex items-center justify-between gap-3">
							<div className="min-w-0">
								<h1 className="text-ios-large-title @xl:text-[22px] @xl:leading-tight font-bold tracking-tight @xl:tracking-[-0.015em] truncate">
									<span className="@xl:hidden">
										{selectedAlbum ??
											(showSharedWall ? 'Shared Wall' : mobileSearchOpen ? 'Search' : 'Photos')}
									</span>
									<span className="hidden @xl:inline">{title}</span>
								</h1>
								{itemCountLabel && (
									<p className="text-[13px] @xl:text-xs text-gray-500 dark:text-gray-400 font-medium">
										{itemCountLabel}
									</p>
								)}
							</div>

							<div className="flex items-center gap-2 shrink-0">
								{/* Mobile top-right circular glass action buttons */}
								{!mobileSearchOpen && selectedAlbum === null && (
									<button
										type="button"
										onClick={openMobileSearch}
										aria-label="Search photos"
										className="@xl:hidden ios-glass-circle inline-flex items-center justify-center w-10 h-10 rounded-full text-gray-900 dark:text-white active:scale-[0.94] transition-all"
									>
										<Search aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={2.2} />
									</button>
								)}
								{mobileSearchOpen && (
									<button
										type="button"
										onClick={closeMobileSearch}
										className="@xl:hidden text-[15px] font-medium text-ios-blue px-1 active:opacity-60 transition-opacity"
									>
										Cancel
									</button>
								)}
								{!showingEmptyActions && !mobileSearchOpen && (
									<>
										<button
											type="button"
											onClick={openCameraApp}
											aria-label="Open Camera"
											className="@xl:hidden ios-glass-circle inline-flex items-center justify-center w-10 h-10 rounded-full text-gray-900 dark:text-white active:scale-[0.94] transition-all"
										>
											<Camera aria-hidden="true" className="w-[18px] h-[18px]" />
										</button>
										<button
											type="button"
											onClick={openCameraApp}
											aria-label="Open Camera"
											className="hidden @xl:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.12] hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium text-gray-800 dark:text-gray-100 active:scale-[0.96] transition-all"
										>
											<Camera aria-hidden="true" className="w-3.5 h-3.5" />
											<span>Camera</span>
										</button>
										<button
											type="button"
											onClick={triggerImport}
											disabled={isImporting}
											aria-label="Import photos"
											className="@xl:hidden ios-glass-circle inline-flex items-center justify-center w-10 h-10 rounded-full text-ios-blue disabled:opacity-50 active:scale-[0.94] transition-all"
										>
											{isImporting ? (
												<Upload aria-hidden="true" className="w-[18px] h-[18px] animate-pulse" />
											) : (
												<Plus aria-hidden="true" className="w-[19px] h-[19px]" strokeWidth={2.4} />
											)}
										</button>
										<button
											type="button"
											onClick={triggerImport}
											disabled={isImporting}
											aria-label="Import photos"
											className="hidden @xl:inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full bg-ios-blue text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 active:scale-[0.96] transition-all"
										>
											{isImporting ? (
												<Upload aria-hidden="true" className="w-3.5 h-3.5 animate-pulse" />
											) : (
												<Plus aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={2.4} />
											)}
											<span>{isImporting ? 'Importing...' : 'Import'}</span>
										</button>
									</>
								)}
							</div>
						</div>

						{/* Desktop Library View Mode Segmented Control */}
						{activeTab === 'library' && selectedAlbum === null && (
							<div className="hidden @xl:flex mt-2.5 justify-start">
								<div
									role="tablist"
									aria-label="Library grouping"
									className="relative inline-grid grid-cols-4 items-center h-[30px] p-[3px] rounded-full bg-black/[0.06] dark:bg-white/[0.1]"
								>
									<span
										aria-hidden="true"
										className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc((100%-6px)/4)] rounded-full bg-white dark:bg-[#2c2c2e] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
										style={{
											transform: `translate3d(${
												Math.max(
													0,
													VIEW_MODES.findIndex(m => m.id === viewMode)
												) * 100
											}%, 0, 0)`,
										}}
									/>
									{VIEW_MODES.map(m => {
										const isActive = viewMode === m.id;
										return (
											<button
												key={m.id}
												type="button"
												role="tab"
												aria-selected={isActive}
												onClick={() => {
													triggerHaptic('light');
													setViewMode(m.id);
												}}
												className={`relative z-10 h-full px-3 flex items-center justify-center rounded-full text-xs leading-none font-medium whitespace-nowrap transition-colors duration-200 active:scale-[0.98] ${
													isActive
														? 'text-black dark:text-white'
														: 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
												}`}
											>
												{m.label}
											</button>
										);
									})}
								</div>
							</div>
						)}

						{/* Search Input when in Search mode (mobile search drawer OR desktop Search tab) */}
						{(activeTab === 'search' || mobileSearchOpen) && selectedAlbum === null && (
							<div className="mt-3 relative">
								<Search
									aria-hidden="true"
									className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								/>
								<input
									type="search"
									value={searchQuery}
									onChange={e => setSearchQuery(e.target.value)}
									placeholder="Photos by date, camera, import, favorite..."
									aria-label="Search photos"
									className="w-full pl-9 pr-8 py-2 rounded-xl bg-black/[0.06] dark:bg-white/10 text-[16px] @xl:text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-ios-blue"
								/>
								{searchQuery && (
									<button
										type="button"
										onClick={() => setSearchQuery('')}
										aria-label="Clear photo search"
										className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
									>
										<X aria-hidden="true" className="w-4 h-4 @xl:w-3.5 @xl:h-3.5" />
									</button>
								)}
							</div>
						)}

						{/* Storage Error Banner */}
						{storageError && (
							<div
								role="alert"
								className="relative z-[60] mt-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-50/95 dark:bg-[#2a1215]/95 backdrop-blur-md border border-red-500/30 text-red-700 dark:text-red-300 shadow-sm text-xs"
							>
								<div className="flex items-center gap-2 min-w-0">
									<AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
									<span className="truncate">{storageError}</span>
								</div>
								<button
									type="button"
									onClick={clearStorageError}
									aria-label="Dismiss error"
									className="p-0.5 rounded hover:bg-red-500/15 shrink-0"
								>
									<X aria-hidden="true" className="w-3.5 h-3.5" />
								</button>
							</div>
						)}
					</div>

					{/* Single-Page Unified Scroll Area (Library Grid + Collections below on mobile) */}
					<div
						ref={scrollContainerRef}
						onScroll={e => handleLibraryScroll(e.currentTarget.scrollTop)}
						className={`flex-1 overflow-y-auto px-0 @xl:px-1 @xl:pb-6 ${
							currentDisplayPhotos.length > 0 ? 'pb-28' : 'pb-12'
						}`}
					>
						<div
							key={`${activeTab}-${selectedAlbum ?? 'root'}-${viewMode}`}
							className="motion-fast-enter"
						>
							{showSharedWall ? (
								<SharedPhotosWall />
							) : showAlbumsOverview ? (
								<AlbumCardsGrid
									albums={albums}
									onSelectAlbum={album => {
										triggerHaptic('light');
										setSelectedAlbum(album.id);
									}}
								/>
							) : (
								<>
									<PhotoGrid
										photos={currentDisplayPhotos}
										viewMode={activeTab === 'library' && selectedAlbum === null ? viewMode : 'all'}
										onSelectPhoto={photo => {
											triggerHaptic('light');
											setSelectedPhotoId(photo.id);
										}}
										onOpenCamera={openCameraApp}
										onTriggerImport={triggerImport}
										emptyTitle={emptyCopy.title}
										emptyDescription={emptyCopy.description}
										showEmptyActions={emptyCopy.showActions}
									/>

									{/* Collections stacked directly below the photo grid on mobile */}
									{activeTab === 'library' && selectedAlbum === null && !mobileSearchOpen && (
										<section
											ref={collectionsRef}
											aria-label="Collections"
											className="@xl:hidden mt-6 px-4 pt-5 pb-safe border-t border-black/[0.06] dark:border-white/[0.1]"
										>
											<div className="flex items-center justify-between mb-3">
												<h2 className="text-[20px] font-bold tracking-tight text-gray-900 dark:text-white">
													Collections
												</h2>
												<span className="text-[13px] font-medium text-gray-500 dark:text-gray-400">
													{albums.length} Albums
												</span>
											</div>
											<div className="grid grid-cols-2 gap-3.5">
												<button
													type="button"
													onClick={() => {
														triggerHaptic('light');
														setSelectedAlbum(null);
														setActiveTab('shared');
													}}
													className="text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue rounded-2xl active:scale-[0.97] transition-transform"
												>
													<div className="aspect-[4/3] relative rounded-2xl overflow-hidden bg-ios-blue/12 mb-1.5 flex items-center justify-center border border-ios-blue/20">
														{sharedPhotos[0] ? (
															<Image
																src={sharedPhotos[0].imageData}
																alt="Shared Wall"
																fill
																className="object-cover"
																unoptimized
															/>
														) : (
															<Globe
																aria-hidden="true"
																strokeWidth={1.6}
																className="w-7 h-7 text-ios-blue"
															/>
														)}
													</div>
													<div className="flex items-center justify-between gap-1 px-0.5">
														<p className="text-[14px] font-semibold text-gray-900 dark:text-white truncate">
															Shared Wall
														</p>
														<ChevronRight
															aria-hidden="true"
															className="w-3.5 h-3.5 text-gray-400 shrink-0"
														/>
													</div>
													<p className="text-[12px] text-gray-500 dark:text-gray-400 px-0.5 tabular-nums">
														{sharedPhotos.length}
													</p>
												</button>
												{albums.map(album => (
													<button
														key={album.id}
														type="button"
														onClick={() => {
															triggerHaptic('light');
															setSelectedAlbum(album.id);
														}}
														className="text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue rounded-2xl active:scale-[0.97] transition-transform"
													>
														<div className="aspect-[4/3] relative rounded-2xl overflow-hidden bg-black/[0.05] dark:bg-white/[0.08] mb-1.5 flex items-center justify-center border border-black/[0.04] dark:border-white/[0.06]">
															{album.image ? (
																<Image
																	src={album.image}
																	alt={album.title}
																	fill
																	className="object-cover"
																	unoptimized
																/>
															) : (
																<ImageIcon
																	aria-hidden="true"
																	strokeWidth={1.5}
																	className="w-7 h-7 text-gray-400 dark:text-gray-500"
																/>
															)}
														</div>
														<div className="flex items-center justify-between gap-1 px-0.5">
															<p className="text-[14px] font-semibold text-gray-900 dark:text-white truncate">
																{album.title}
															</p>
															<ChevronRight
																aria-hidden="true"
																className="w-3.5 h-3.5 text-gray-400 shrink-0"
															/>
														</div>
														<p className="text-[12px] text-gray-500 dark:text-gray-400 px-0.5 tabular-nums">
															{album.count}
														</p>
													</button>
												))}
											</div>
										</section>
									)}
								</>
							)}
						</div>
					</div>

					{/* Floating Glass Pill (shown on mobile Library only, hides when viewing Collections) */}
					{activeTab === 'library' &&
						selectedAlbum === null &&
						!mobileSearchOpen &&
						!viewingCollections &&
						currentDisplayPhotos.length > 0 && (
							<div className="@xl:hidden pointer-events-none absolute bottom-0 left-0 right-0 z-30 flex justify-center px-3.5 pt-1.5 pb-safe ios-floating-dock-inset">
								<div
									role="tablist"
									aria-label="Library grouping"
									data-collapsed={pillCollapsed ? 'true' : 'false'}
									className={`ios-glass-pill pointer-events-auto relative inline-grid grid-cols-3 items-center h-[46px] p-1 rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
										pillCollapsed ? 'scale-[0.9] opacity-80' : 'scale-100 opacity-100'
									}`}
								>
									<span
										aria-hidden="true"
										className="ios-glass-tab-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
										style={{
											transform: `translate3d(${Math.max(0, mobileViewIndex) * 100}%, 0, 0)`,
											opacity: mobileViewIndex < 0 ? 0 : 1,
										}}
									/>
									{MOBILE_VIEW_MODES.map(m => {
										const isActive = viewMode === m.id;
										return (
											<button
												key={m.id}
												type="button"
												role="tab"
												aria-selected={isActive}
												onClick={() => {
													triggerHaptic('light');
													setViewMode(m.id);
												}}
												className={`relative z-10 h-full px-4 flex items-center justify-center rounded-full text-[13px] leading-none font-semibold tracking-[-0.01em] whitespace-nowrap transition-colors duration-200 active:scale-[0.96] ${
													isActive
														? 'text-black dark:text-white'
														: 'text-[#3c3c43]/85 dark:text-white/75'
												}`}
											>
												{m.label}
											</button>
										);
									})}
								</div>
							</div>
						)}
				</div>

				{/* Fullscreen Photo Viewer */}
				<PhotoViewerModal
					photo={selectedPhoto}
					onClose={() => setSelectedPhotoId(null)}
					onToggleFavorite={handleToggleFavorite}
					onDelete={handleDeletePhoto}
					onPrev={selectPrevPhoto}
					onNext={selectNextPhoto}
					hasPrev={hasPrevPhoto}
					hasNext={hasNextPhoto}
				/>
			</div>
		</div>
	);
}
