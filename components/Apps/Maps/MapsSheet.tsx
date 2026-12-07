'use client';

import { useState } from 'react';
import {
	Bookmark,
	Briefcase,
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
import { formatIlmiAddress, type VisitorMapPin } from '../../../utils/ilmiCloud/protocol';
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
	onCheckInAt: (cityLabel: string, note: string, lat: number, lon: number) => void;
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
	const [collapsed, setCollapsed] = useState(false);
	const [showCheckInForm, setShowCheckInForm] = useState(false);
	const [checkInNote, setCheckInNote] = useState('');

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

	return (
		<div className="absolute bottom-0 left-0 right-0 @2xl:top-4 @2xl:left-4 @2xl:bottom-4 @2xl:right-auto @2xl:w-[320px] z-20 pointer-events-none flex flex-col justify-end @2xl:justify-start">
			<div
				className={`pointer-events-auto backdrop-blur-2xl w-full rounded-t-3xl @2xl:rounded-2xl pb-[max(env(safe-area-inset-bottom),1.75rem)] @2xl:pb-4 pt-2.5 px-4 shadow-2xl border-t @2xl:border ${
					collapsed ? 'max-h-[112px] @2xl:max-h-full' : 'max-h-[58vh] @2xl:max-h-full'
				} overflow-y-auto transition-all duration-300 ${
					darkMode
						? 'bg-[#1c1c1e]/90 border-white/15 text-white'
						: 'bg-white/90 border-black/10 text-black'
				}`}
			>
				{/* Interactive Drag Grabber (narrow / mobile layout) */}
				<button
					type="button"
					onClick={() => setCollapsed(prev => !prev)}
					aria-label={collapsed ? 'Expand maps sheet' : 'Collapse maps sheet'}
					aria-expanded={!collapsed}
					className="w-full py-1.5 mb-2 flex items-center justify-center @2xl:hidden active:opacity-60"
				>
					<span className="w-10 h-1 bg-gray-400/60 rounded-full block" />
				</button>

				{/* Search Capsule */}
				<form
					onSubmit={e => {
						e.preventDefault();
						setCollapsed(false);
						if (searchQuery.trim()) onSearchSubmit(searchQuery);
					}}
					className="flex items-center gap-2 mb-3"
				>
					<div className="flex-1 flex items-center rounded-xl px-3 py-2 border bg-black/5 dark:bg-white/10 border-black/5 dark:border-white/10">
						<Search
							aria-hidden="true"
							size={14}
							className="text-gray-500 dark:text-gray-400 mr-2 shrink-0"
						/>
						<input
							id="maps-search-input"
							name="maps-search-input"
							type="text"
							className="flex-1 bg-transparent border-none outline-none text-sm placeholder-gray-500 dark:placeholder-gray-400 min-w-0"
							placeholder="Search Maps (e.g. Tokyo, Monas)"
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

				<div className={collapsed ? 'hidden @2xl:block' : ''}>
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
											onClick={() => onMessageVisitor(formatIlmiAddress(selectedVisitor.ownerHandle))}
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
						<div className="mb-3 p-3 rounded-2xl bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/10 space-y-2.5">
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
											onCheckInAt(selectedPlace.name, checkInNote, selectedPlace.lat, selectedPlace.lon);
											setCheckInNote('');
											setShowCheckInForm(false);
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
						<div className="mb-3 space-y-1.5">
							<h3 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-1">
								Search Results
							</h3>
							<div className="space-y-1">
								{searchResults.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
									>
										<span className="w-7 h-7 rounded-full bg-ios-red/15 text-ios-red flex items-center justify-center shrink-0">
											<MapPin aria-hidden="true" size={13} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-xs font-semibold truncate">{place.name}</span>
											<span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
												{place.subtitle}
											</span>
										</span>
									</button>
								))}
							</div>
						</div>
					)}
					{searchError && (
						<p className="text-xs text-gray-500 dark:text-gray-400 mb-2 px-1">{searchError}</p>
					)}

					{/* Favorites */}
					{(filteredFavorites.length > 0 || filteredSaved.length > 0) && (
						<div className="space-y-2 mb-3">
							<h3 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-1">
								Favorites
							</h3>
							{filteredFavorites.length > 0 && (
								<div className="grid grid-cols-2 gap-2">
									{filteredFavorites.map(({ kind, place }) => (
										<button
											key={place.id}
											type="button"
											onClick={() => onSelectPlace(place)}
											aria-label={`Show ${place.name} on map`}
											className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 flex items-center gap-2.5 text-left active:scale-95 transition-all"
										>
											<span
												className={`w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0 ${
													kind === 'home' ? 'bg-ios-blue' : 'bg-ios-orange'
												}`}
											>
												{kind === 'home' ? (
													<House aria-hidden="true" size={13} />
												) : (
													<Briefcase aria-hidden="true" size={13} />
												)}
											</span>
											<span className="min-w-0">
												<span className="block text-xs font-semibold truncate">{place.name}</span>
												<span className="block text-[10px] text-gray-500 dark:text-gray-400 truncate">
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
								<div className="space-y-1">
									{filteredSaved.map(place => (
										<button
											key={place.id}
											type="button"
											onClick={() => onSelectPlace(place)}
											aria-label={`Show saved place ${place.name} on map`}
											className="w-full text-left p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors active:scale-[0.98]"
										>
											<span className="w-7 h-7 rounded-full bg-ios-orange/15 text-ios-orange flex items-center justify-center shrink-0">
												<Bookmark aria-hidden="true" size={13} fill="currentColor" />
											</span>
											<span className="min-w-0 flex-1">
												<span className="block text-xs font-semibold truncate">{place.name}</span>
												<span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
													{place.subtitle}
												</span>
											</span>
										</button>
									))}
								</div>
							)}
						</div>
					)}

					{/* Recent Searches */}
					{filteredRecents.length > 0 && (
						<div className="space-y-1.5 mb-3">
							<div className="flex items-center justify-between px-1">
								<h3 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
									Recents
								</h3>
								<button
									type="button"
									onClick={onClearRecents}
									aria-label="Clear recent places"
									className="text-[11px] font-medium text-ios-blue hover:opacity-75 transition-opacity"
								>
									Clear
								</button>
							</div>
							<div className="space-y-1">
								{filteredRecents.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors active:scale-[0.98]"
									>
										<span className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400 flex items-center justify-center shrink-0">
											<Clock aria-hidden="true" size={13} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-xs font-semibold truncate">{place.name}</span>
											<span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
												{place.subtitle}
											</span>
										</span>
									</button>
								))}
							</div>
						</div>
					)}

					{/* Live Visitor Check-Ins Section */}
					<div className="mb-3 space-y-1.5">
						<div className="flex items-center justify-between px-1">
							<h3 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider inline-flex items-center gap-1">
								<Users aria-hidden="true" size={11} />
								<span>Visitors ({visitorPins.length})</span>
							</h3>
							<button
								type="button"
								onClick={onWorldView}
								aria-label="World view"
								className="inline-flex items-center gap-1 text-[11px] font-medium text-ios-blue hover:underline"
							>
								<Globe aria-hidden="true" size={11} />
								<span>World View</span>
							</button>
						</div>
						{visitorPins.length === 0 ? (
							<p className="text-[11px] text-gray-500 dark:text-gray-400 px-1">
								Search any city and tap Check In Here to drop your visitor pin on the map.
							</p>
						) : (
							<div className="flex items-center gap-1.5 flex-wrap">
								{visitorPins.slice(0, 10).map(pin => (
									<button
										key={pin.ownerHandle}
										type="button"
										onClick={() => onSelectVisitorPin(pin)}
										className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/5 dark:bg-white/10 hover:bg-ios-blue/15 hover:text-ios-blue active:scale-95 transition-all"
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

					{/* Curated Guides */}
					{filteredCurated.length > 0 && (
						<div className="space-y-1.5">
							<h3 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-1">
								Explore Guides
							</h3>
							<div className="space-y-1">
								{filteredCurated.map(place => (
									<button
										key={place.id}
										type="button"
										onClick={() => onSelectPlace(place)}
										className="w-full text-left p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
									>
										<span className="w-7 h-7 rounded-full bg-ios-blue/15 text-ios-blue flex items-center justify-center shrink-0">
											<MapPin aria-hidden="true" size={13} />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-xs font-semibold truncate">{place.name}</span>
											<span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
												{place.subtitle}
											</span>
										</span>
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
