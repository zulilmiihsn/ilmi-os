'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
	APPLICATIONS_FOLDER_ID,
	TRASH_FOLDER_ID,
	loadFileSystem,
	createFolder as fsCreateFolder,
	createFile as fsCreateFile,
	createAppAlias as fsCreateAppAlias,
	deleteItem as fsDeleteItem,
	moveToTrash as fsMoveToTrash,
	restoreFromTrash as fsRestoreFromTrash,
	emptyTrash as fsEmptyTrash,
	renameItem as fsRenameItem,
	subscribeFileSystemChanged,
	getBreadcrumbs,
	FileItem,
} from '@/utils/fileSystem';
import { useAppsStore } from '@/stores/apps';
import { isMacosApp } from '@/types';
import { consumePendingFinderFolder, subscribeFinderNavigation } from './finderNavigation';
import { DialogState, SidebarSection } from './types';

function isInsideTrash(items: FileItem[], item: FileItem): boolean {
	const visited = new Set<string>();
	let parent = item.parentId;
	while (parent) {
		if (parent === TRASH_FOLDER_ID) return true;
		if (visited.has(parent)) return false;
		visited.add(parent);
		const match = items.find(i => i.id === parent);
		parent = match?.parentId ?? null;
	}
	return false;
}

export function useFinder() {
	const [initialFolderId] = useState<string | null>(() => consumePendingFinderFolder() ?? null);
	const [currentFolderId, setCurrentFolderId] = useState<string | null>(initialFolderId);
	const [history, setHistory] = useState<(string | null)[]>([initialFolderId]);
	const [historyIndex, setHistoryIndex] = useState(0);
	const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState('');
	const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

	// File system items from shared storage
	const [allItems, setAllItems] = useState<FileItem[]>([]);

	// Dialog states
	const [dialog, setDialog] = useState<DialogState>({ type: null });
	const [dialogInput, setDialogInput] = useState('');
	const [dialogError, setDialogError] = useState<string | null>(null);
	const [statusToast, setStatusToast] = useState<string | null>(null);
	const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const installedApps = useAppsStore(state => state.apps);

	useEffect(() => {
		return () => {
			if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
		};
	}, []);

	// Refresh file system
	const refreshItems = useCallback(() => {
		const fs = loadFileSystem();
		setAllItems(fs.items);
	}, []);

	useEffect(() => {
		refreshItems();
		// Cross-tab via `storage` plus same-document writes (e.g. Terminal
		// mkdir while Finder is open) via the local filesystem event.
		return subscribeFileSystemChanged(refreshItems);
	}, [refreshItems]);

	useEffect(() => {
		setDialogError(null);
	}, [dialog.type]);

	// Navigation handlers
	const navigateTo = useCallback(
		(folderId: string | null) => {
			if (folderId === currentFolderId) return;
			const newHistory = history.slice(0, historyIndex + 1);
			newHistory.push(folderId);
			setHistory(newHistory);
			setHistoryIndex(newHistory.length - 1);
			setCurrentFolderId(folderId);
			setSelectedItemId(null);
			setSearchQuery('');
		},
		[currentFolderId, history, historyIndex]
	);

	// Listen for external navigation requests (e.g. clicking Trash in the Dock).
	useEffect(() => {
		return subscribeFinderNavigation(targetFolderId => {
			navigateTo(targetFolderId);
		});
	}, [navigateTo]);

	const goBack = useCallback(() => {
		if (historyIndex > 0) {
			const newIndex = historyIndex - 1;
			const target = history[newIndex];
			if (target === undefined) return;
			setHistoryIndex(newIndex);
			setCurrentFolderId(target);
			setSelectedItemId(null);
		}
	}, [history, historyIndex]);

	const goForward = useCallback(() => {
		if (historyIndex < history.length - 1) {
			const newIndex = historyIndex + 1;
			const target = history[newIndex];
			if (target === undefined) return;
			setHistoryIndex(newIndex);
			setCurrentFolderId(target);
			setSelectedItemId(null);
		}
	}, [history, historyIndex]);

	const isTrashView = currentFolderId === TRASH_FOLDER_ID;
	const isApplicationsView = currentFolderId === APPLICATIONS_FOLDER_ID;

	const applicationItems = useMemo<FileItem[]>(() => {
		const iso = '2026-01-01T00:00:00.000Z';
		return installedApps.filter(isMacosApp).map(app => ({
			id: `app:${app.id}`,
			name: app.macosName ?? app.name,
			type: 'file' as const,
			parentId: APPLICATIONS_FOLDER_ID,
			size: 48 * 1024 * 1024,
			modified: iso,
			created: iso,
			icon: app.icon,
			aliasAppId: app.id,
		}));
	}, [installedApps]);

	// Current items in folder
	const currentItems = useMemo(() => {
		if (isApplicationsView) {
			const query = searchQuery.toLowerCase().trim();
			return query
				? applicationItems.filter(item => item.name.toLowerCase().includes(query))
				: applicationItems;
		}
		if (searchQuery.trim()) {
			const query = searchQuery.toLowerCase().trim();
			return allItems.filter(item => {
				const trashed = isInsideTrash(allItems, item);
				if (isTrashView ? !trashed : trashed) return false;
				return item.name.toLowerCase().includes(query);
			});
		}
		return allItems.filter(item => item.parentId === currentFolderId);
	}, [allItems, applicationItems, currentFolderId, isApplicationsView, isTrashView, searchQuery]);

	const nonTrashedCount = useMemo(
		() => allItems.filter(item => !isInsideTrash(allItems, item)).length,
		[allItems]
	);

	// Current breadcrumbs
	const breadcrumbs = useMemo(() => {
		return getBreadcrumbs(currentFolderId);
	}, [currentFolderId]);

	// Selected item details
	const selectedItem = useMemo(() => {
		if (isApplicationsView) {
			return applicationItems.find(i => i.id === selectedItemId);
		}
		return allItems.find(i => i.id === selectedItemId);
	}, [allItems, applicationItems, isApplicationsView, selectedItemId]);

	// Sidebar configuration
	const sidebarSections: SidebarSection[] = useMemo(() => {
		const findId = (name: string) =>
			allItems.find(i => i.type === 'folder' && i.name.toLowerCase() === name.toLowerCase())?.id ||
			null;

		return [
			{
				title: 'Favorites',
				items: [
					{ id: 'home', name: 'Home', icon: 'home', folderId: null },
					{
						id: 'applications',
						name: 'Applications',
						icon: 'apps',
						folderId: APPLICATIONS_FOLDER_ID,
					},
					{ id: 'desktop', name: 'Desktop', icon: 'desktop', folderId: findId('Desktop') },
					{ id: 'documents', name: 'Documents', icon: 'file-text', folderId: findId('Documents') },
					{ id: 'downloads', name: 'Downloads', icon: 'download', folderId: findId('Downloads') },
					{ id: 'pictures', name: 'Pictures', icon: 'image', folderId: findId('Pictures') },
				],
			},
		];
	}, [allItems]);

	const failDialog = useCallback((message: string) => {
		setDialogError(message);
	}, []);

	// Dialog action triggers: dialogs stay open with an error when the
	// change could not be persisted, so input is never silently dropped.
	const handleCreateFolder = useCallback(() => {
		if (!dialogInput.trim()) return;
		if (!fsCreateFolder(dialogInput.trim(), currentFolderId)) {
			failDialog('Could not save the new folder. Storage may be unavailable or full.');
			return;
		}
		setDialogError(null);
		setDialog({ type: null });
		setDialogInput('');
		refreshItems();
	}, [dialogInput, currentFolderId, refreshItems, failDialog]);

	const handleCreateFile = useCallback(() => {
		if (!dialogInput.trim()) return;
		if (!fsCreateFile(dialogInput.trim(), currentFolderId, 'New file content')) {
			failDialog('Could not save the new file. Storage may be unavailable or full.');
			return;
		}
		setDialogError(null);
		setDialog({ type: null });
		setDialogInput('');
		refreshItems();
	}, [dialogInput, currentFolderId, refreshItems, failDialog]);

	const handleRename = useCallback(() => {
		if (!dialog.targetItem || !dialogInput.trim()) return;
		if (!fsRenameItem(dialog.targetItem.id, dialogInput.trim())) {
			failDialog('Could not rename the item. Storage may be unavailable.');
			return;
		}
		setDialogError(null);
		setDialog({ type: null });
		setDialogInput('');
		refreshItems();
	}, [dialog.targetItem, dialogInput, refreshItems, failDialog]);

	const handleDelete = useCallback(() => {
		if (!dialog.targetItem) return;
		const ok = isTrashView
			? fsDeleteItem(dialog.targetItem.id)
			: fsMoveToTrash(dialog.targetItem.id);
		if (!ok) {
			failDialog(
				isTrashView
					? 'Could not permanently delete the item. Storage may be unavailable.'
					: 'Could not move the item to Trash. Storage may be unavailable.'
			);
			return;
		}
		setDialogError(null);
		if (selectedItemId === dialog.targetItem.id) {
			setSelectedItemId(null);
		}
		setDialog({ type: null });
		refreshItems();
	}, [dialog.targetItem, isTrashView, selectedItemId, refreshItems, failDialog]);

	const handleRestore = useCallback(
		(item: FileItem) => {
			if (!fsRestoreFromTrash(item.id)) return;
			if (selectedItemId === item.id) {
				setSelectedItemId(null);
			}
			refreshItems();
		},
		[selectedItemId, refreshItems]
	);

	const handleEmptyTrash = useCallback(() => {
		if (!fsEmptyTrash()) {
			failDialog('Could not empty the Trash. Storage may be unavailable.');
			return;
		}
		setDialogError(null);
		setSelectedItemId(null);
		setDialog({ type: null });
		refreshItems();
	}, [refreshItems, failDialog]);

	const handleOpenApp = useCallback((appId: string) => {
		if (typeof window === 'undefined') return;
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
	}, []);

	const handleMakeAliasOnDesktop = useCallback(
		(item: FileItem) => {
			if (!item.aliasAppId) return;
			const created = fsCreateAppAlias(
				item.aliasAppId,
				item.name,
				item.icon ?? '',
				'folder-desktop'
			);
			if (!created) return;
			refreshItems();
			setStatusToast(`Added "${created.name}" alias to Desktop`);
			if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
			toastTimerRef.current = setTimeout(() => setStatusToast(null), 2600);
		},
		[refreshItems]
	);

	return {
		currentFolderId,
		isTrashView,
		isApplicationsView,
		statusToast,
		nonTrashedCount,
		history,
		historyIndex,
		selectedItemId,
		setSelectedItemId,
		searchQuery,
		setSearchQuery,
		viewMode,
		setViewMode,
		allItems,
		dialog,
		setDialog,
		dialogInput,
		setDialogInput,
		dialogError,
		navigateTo,
		goBack,
		goForward,
		currentItems,
		breadcrumbs,
		selectedItem,
		sidebarSections,
		handleCreateFolder,
		handleCreateFile,
		handleRename,
		handleDelete,
		handleRestore,
		handleEmptyTrash,
		handleOpenApp,
		handleMakeAliasOnDesktop,
	};
}
