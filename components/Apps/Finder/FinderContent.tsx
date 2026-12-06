'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { FileItem, formatDate, formatFileSize } from '../../../utils/fileSystem';
import { isEditableTextFile, requestOpenFileInTextEdit } from '../TextEdit/textEditBridge';
import { DialogState } from './types';

type SortField = 'name' | 'modified' | 'size';
type SortDirection = 'asc' | 'desc';

function isSafeIconPath(value: string | undefined): value is string {
	return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
}

function AliasArrowBadge({ small = false }: { small?: boolean }) {
	return (
		<span
			aria-hidden="true"
			className={`absolute bottom-0 left-0 flex items-center justify-center rounded-[3px] bg-white/95 shadow-sm border border-black/15 ${
				small ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
			}`}
		>
			<svg
				viewBox="0 0 12 12"
				fill="none"
				stroke="#111827"
				strokeWidth="1.8"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={small ? 'w-2 h-2' : 'w-2.5 h-2.5'}
			>
				<path d="M2.5 9.5C2.8 6.5 4.8 4.8 8.5 4.8H9.5" />
				<polyline points="7 2.5 9.5 4.8 7 7.1" />
			</svg>
		</span>
	);
}

interface FinderContentProps {
	isTrashView: boolean;
	isApplicationsView: boolean;
	currentItems: FileItem[];
	viewMode: 'grid' | 'list';
	selectedItemId: string | null;
	setSelectedItemId: (id: string | null) => void;
	navigateTo: (folderId: string | null) => void;
	setDialog: (dialog: DialogState) => void;
	onOpenApp: (appId: string) => void;
	selectedItem?: FileItem;
}

export const FinderContent: React.FC<FinderContentProps> = ({
	isTrashView,
	isApplicationsView,
	currentItems,
	viewMode,
	selectedItemId,
	setSelectedItemId,
	navigateTo,
	setDialog,
	onOpenApp,
	selectedItem,
}) => {
	const [sortField, setSortField] = useState<SortField>('name');
	const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

	const toggleSort = (field: SortField) => {
		if (sortField === field) {
			setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
		} else {
			setSortField(field);
			setSortDirection(field === 'modified' || field === 'size' ? 'desc' : 'asc');
		}
	};

	const sortedItems = useMemo(() => {
		const dir = sortDirection === 'asc' ? 1 : -1;
		return [...currentItems].sort((a, b) => {
			if (sortField === 'name') {
				return a.name.localeCompare(b.name) * dir;
			}
			if (sortField === 'modified') {
				return (new Date(a.modified).getTime() - new Date(b.modified).getTime()) * dir;
			}
			const sizeA = a.type === 'file' ? (a.size ?? 0) : -1;
			const sizeB = b.type === 'file' ? (b.size ?? 0) : -1;
			return (sizeA - sizeB) * dir;
		});
	}, [currentItems, sortField, sortDirection]);

	const renderSortIcon = (field: SortField) => {
		if (sortField !== field) return null;
		return sortDirection === 'asc' ? (
			<ChevronUp aria-hidden="true" className="w-3 h-3 inline-block ml-0.5" />
		) : (
			<ChevronDown aria-hidden="true" className="w-3 h-3 inline-block ml-0.5" />
		);
	};

	return (
		<div className="flex-1 flex flex-col overflow-hidden">
			{/* Content Area */}
			<div
				className="flex-1 overflow-y-auto p-4 bg-white dark:bg-[#1E1E1E]"
				onClick={() => setSelectedItemId(null)}
			>
				{sortedItems.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400">
						{isTrashView ? (
							<svg
								aria-hidden="true"
								className="w-12 h-12 mb-2 text-gray-300 dark:text-gray-600"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.2"
							>
								<polyline points="3 6 5 6 21 6" />
								<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
							</svg>
						) : (
							<svg
								aria-hidden="true"
								className="w-12 h-12 mb-2 text-gray-300 dark:text-gray-600"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1"
							>
								<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
							</svg>
						)}
						<p className="text-sm font-medium">
							{isTrashView ? 'Trash is empty' : 'This folder is empty'}
						</p>
					</div>
				) : viewMode === 'grid' ? (
					<div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-4">
						{sortedItems.map(item => {
							const isSelected = selectedItemId === item.id;
							const activateItem = () => {
								if (item.aliasAppId && !isTrashView) {
									onOpenApp(item.aliasAppId);
								} else if (item.type === 'folder') {
									navigateTo(item.id);
								} else if (!isTrashView && isEditableTextFile(item)) {
									requestOpenFileInTextEdit(item.id);
								} else {
									setDialog({ type: 'preview', targetItem: item });
								}
							};
							return (
								<div
									key={item.id}
									draggable={isApplicationsView && Boolean(item.aliasAppId)}
									onDragStart={e => {
										if (!isApplicationsView || !item.aliasAppId) return;
										e.dataTransfer.setData(
											'application/x-ilmi-app-alias',
											JSON.stringify({
												appId: item.aliasAppId,
												name: item.name,
												icon: item.icon ?? '',
											})
										);
										e.dataTransfer.effectAllowed = 'link';
									}}
									onClick={e => {
										e.stopPropagation();
										setSelectedItemId(item.id);
									}}
									onKeyDown={e => {
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											activateItem();
										}
									}}
									role="button"
									tabIndex={0}
									aria-label={item.name}
									onDoubleClick={activateItem}
									className="group flex flex-col items-center p-1.5 rounded-lg cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5 text-gray-800 dark:text-gray-200"
								>
									<div
										className={`p-1.5 rounded-lg mb-1 transition-colors ${
											isSelected ? 'bg-black/10 dark:bg-white/15' : ''
										}`}
									>
										{item.aliasAppId && isSafeIconPath(item.icon) ? (
											<div className="relative w-12 h-12">
												<Image
													src={item.icon}
													alt=""
													width={48}
													height={48}
													className="w-12 h-12 object-contain rounded-[11px] drop-shadow-sm pointer-events-none"
													unoptimized
												/>
												{!isApplicationsView && <AliasArrowBadge />}
											</div>
										) : item.type === 'folder' ? (
											<svg
												aria-hidden="true"
												className="w-12 h-12 text-ios-blue"
												viewBox="0 0 24 24"
												fill="currentColor"
											>
												<path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
											</svg>
										) : (
											<svg
												aria-hidden="true"
												className="w-12 h-12 text-gray-400 dark:text-gray-300"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												strokeWidth="1.5"
											>
												<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
												<polyline points="14 2 14 8 20 8" />
												<line x1="16" y1="13" x2="8" y2="13" />
												<line x1="16" y1="17" x2="8" y2="17" />
												<line x1="10" y1="9" x2="8" y2="9" />
											</svg>
										)}
									</div>
									<span
										className={`text-xs text-center break-all line-clamp-2 max-w-full font-medium px-1.5 py-0.5 rounded ${
											isSelected ? 'bg-ios-blue text-white' : ''
										}`}
									>
										{item.name}
									</span>
								</div>
							);
						})}
					</div>
				) : (
					<div className="w-full">
						<div className="grid grid-cols-12 text-[11px] font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10 pb-1.5 mb-1 px-2">
							<button
								type="button"
								onClick={e => {
									e.stopPropagation();
									toggleSort('name');
								}}
								className="col-span-6 text-left hover:text-gray-900 dark:hover:text-white flex items-center"
							>
								<span>Name</span>
								{renderSortIcon('name')}
							</button>
							<button
								type="button"
								onClick={e => {
									e.stopPropagation();
									toggleSort('modified');
								}}
								className="col-span-3 text-left hover:text-gray-900 dark:hover:text-white flex items-center"
							>
								<span>Date Modified</span>
								{renderSortIcon('modified')}
							</button>
							<button
								type="button"
								onClick={e => {
									e.stopPropagation();
									toggleSort('size');
								}}
								className="col-span-3 text-right hover:text-gray-900 dark:hover:text-white flex items-center justify-end"
							>
								<span>Size</span>
								{renderSortIcon('size')}
							</button>
						</div>
						<div className="space-y-0.5">
							{sortedItems.map(item => {
								const isSelected = selectedItemId === item.id;
								const activateItem = () => {
									if (item.aliasAppId && !isTrashView) {
										onOpenApp(item.aliasAppId);
									} else if (item.type === 'folder') {
										navigateTo(item.id);
									} else if (!isTrashView && isEditableTextFile(item)) {
										requestOpenFileInTextEdit(item.id);
									} else {
										setDialog({ type: 'preview', targetItem: item });
									}
								};
								return (
									<div
										key={item.id}
										draggable={isApplicationsView && Boolean(item.aliasAppId)}
										onDragStart={e => {
											if (!isApplicationsView || !item.aliasAppId) return;
											e.dataTransfer.setData(
												'application/x-ilmi-app-alias',
												JSON.stringify({
													appId: item.aliasAppId,
													name: item.name,
													icon: item.icon ?? '',
												})
											);
											e.dataTransfer.effectAllowed = 'link';
										}}
										onClick={e => {
											e.stopPropagation();
											setSelectedItemId(item.id);
										}}
										onKeyDown={e => {
											if (e.key === 'Enter' || e.key === ' ') {
												e.preventDefault();
												activateItem();
											}
										}}
										role="button"
										tabIndex={0}
										aria-label={item.name}
										onDoubleClick={activateItem}
										className={`grid grid-cols-12 items-center px-2 py-1.5 rounded text-xs cursor-pointer ${
											isSelected
												? 'bg-ios-blue text-white'
												: 'hover:bg-black/5 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300'
										}`}
									>
										<div className="col-span-6 flex items-center gap-2 truncate">
											{item.aliasAppId && isSafeIconPath(item.icon) ? (
												<span className="relative w-4 h-4 shrink-0">
													<Image
														src={item.icon}
														alt=""
														width={16}
														height={16}
														className="w-4 h-4 object-contain rounded-[3px] pointer-events-none"
														unoptimized
													/>
													{!isApplicationsView && <AliasArrowBadge small />}
												</span>
											) : item.type === 'folder' ? (
												<svg
													aria-hidden="true"
													className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-ios-blue'}`}
													viewBox="0 0 24 24"
													fill="currentColor"
												>
													<path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
												</svg>
											) : (
												<svg
													aria-hidden="true"
													className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-gray-400'}`}
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
													<polyline points="14 2 14 8 20 8" />
												</svg>
											)}
											<span className="truncate">{item.name}</span>
										</div>
										<span
											className={`col-span-3 text-[11px] truncate ${
												isSelected ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
											}`}
										>
											{formatDate(item.modified)}
										</span>
										<span
											className={`col-span-3 text-[11px] text-right truncate ${
												isSelected ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
											}`}
										>
											{item.type === 'file' && item.size !== undefined
												? formatFileSize(item.size)
												: '--'}
										</span>
									</div>
								);
							})}
						</div>
					</div>
				)}
			</div>

			{/* Status Bar */}
			<div className="h-6 bg-[#F6F6F6] dark:bg-[#282828] border-t border-gray-300/40 dark:border-black/50 px-3 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
				<span>{currentItems.length} items</span>
				{selectedItem && (
					<span>
						Selected: {selectedItem.name}{' '}
						{selectedItem.size ? `(${formatFileSize(selectedItem.size)})` : ''}
					</span>
				)}
			</div>
		</div>
	);
};
