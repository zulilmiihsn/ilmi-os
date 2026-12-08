'use client';

import Image from 'next/image';
import { Camera, Folder, Globe, Heart, Image as ImageIcon, Search, Upload } from 'lucide-react';
import type { Album, AlbumId, PhotosTab } from '../types';

interface PhotosSidebarProps {
	activeTab: PhotosTab;
	setActiveTab: (tab: PhotosTab) => void;
	selectedAlbum: AlbumId | null;
	setSelectedAlbum: (album: AlbumId | null) => void;
	albums: Album[];
	sharedCount?: number;
}

function renderAlbumFallbackIcon(id: AlbumId) {
	const className = 'w-3 h-3 text-ios-blue';
	switch (id) {
		case 'Favorites':
			return <Heart aria-hidden="true" className={className} />;
		case 'Camera':
			return <Camera aria-hidden="true" className={className} />;
		case 'Imports':
			return <Upload aria-hidden="true" className={className} />;
		case 'Recents':
			return <ImageIcon aria-hidden="true" className={className} />;
	}
}

export default function PhotosSidebar({
	activeTab,
	setActiveTab,
	selectedAlbum,
	setSelectedAlbum,
	albums,
	sharedCount = 0,
}: PhotosSidebarProps) {
	const navItems: { id: PhotosTab; label: string; icon: React.ReactNode; badge?: number }[] = [
		{
			id: 'library',
			label: 'Library',
			icon: <ImageIcon aria-hidden="true" className="w-4 h-4 shrink-0 text-ios-blue" />,
		},
		{
			id: 'shared',
			label: 'Shared Wall',
			icon: <Globe aria-hidden="true" className="w-4 h-4 shrink-0 text-ios-blue" />,
			badge: sharedCount > 0 ? sharedCount : undefined,
		},
		{
			id: 'foryou',
			label: 'For You',
			icon: <Heart aria-hidden="true" className="w-4 h-4 shrink-0 text-ios-blue" />,
		},
		{
			id: 'albums',
			label: 'Albums',
			icon: <Folder aria-hidden="true" className="w-4 h-4 shrink-0 text-ios-blue" />,
		},
		{
			id: 'search',
			label: 'Search',
			icon: <Search aria-hidden="true" className="w-4 h-4 shrink-0 text-ios-blue" />,
		},
	];

	return (
		<aside className="hidden @xl:flex flex-col w-56 h-full border-r border-gray-200/80 dark:border-white/10 bg-[#f6f6f6]/85 dark:bg-[#161618]/90 backdrop-blur-xl shrink-0">
			<div className="p-3 pt-4">
				<h2 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 px-2 mb-1.5">
					Photos
				</h2>
				<ul className="space-y-0.5">
					{navItems.map(item => {
						const isActive = activeTab === item.id && selectedAlbum === null;
						return (
							<li key={item.id}>
								<button
									type="button"
									onClick={() => {
										setActiveTab(item.id);
										setSelectedAlbum(null);
									}}
									className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
										isActive
											? 'bg-black/[0.08] dark:bg-white/[0.12] text-gray-900 dark:text-white'
											: 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-gray-700 dark:text-gray-300'
									}`}
								>
									{item.icon}
									<span className="flex-1 truncate">{item.label}</span>
									{item.badge !== undefined && (
										<span className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
											{item.badge}
										</span>
									)}
								</button>
							</li>
						);
					})}
				</ul>
			</div>

			<div className="p-3 pt-1 flex-1 overflow-y-auto">
				<h2 className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 px-2 mb-1.5">
					My Albums
				</h2>
				<ul className="space-y-0.5">
					{albums.map(album => {
						const isSelected = selectedAlbum === album.id;
						return (
							<li key={album.id}>
								<button
									type="button"
									onClick={() => {
										setActiveTab('albums');
										setSelectedAlbum(album.id);
									}}
									className={`w-full text-left px-2 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
										isSelected
											? 'bg-black/[0.08] dark:bg-white/[0.12] text-gray-900 dark:text-white'
											: 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-gray-700 dark:text-gray-300'
									}`}
								>
									<div className="w-5 h-5 rounded overflow-hidden relative shrink-0 flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08]">
										{album.image ? (
											<Image src={album.image} alt="" fill className="object-cover" unoptimized />
										) : (
											renderAlbumFallbackIcon(album.id)
										)}
									</div>
									<span className="truncate flex-1">{album.title}</span>
									<span className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
										{album.count}
									</span>
								</button>
							</li>
						);
					})}
				</ul>
			</div>
		</aside>
	);
}
