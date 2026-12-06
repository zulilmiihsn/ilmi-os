'use client';

import React from 'react';
import { useFinder } from './Finder/useFinder';
import { FinderToolbar } from './Finder/FinderToolbar';
import { FinderSidebar } from './Finder/FinderSidebar';
import { FinderContent } from './Finder/FinderContent';
import { FinderModals } from './Finder/FinderModals';

export default function Finder() {
	const {
		currentFolderId,
		isTrashView,
		isApplicationsView,
		statusToast,
		history,
		historyIndex,
		selectedItemId,
		setSelectedItemId,
		searchQuery,
		setSearchQuery,
		viewMode,
		setViewMode,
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
	} = useFinder();

	return (
		<div className="finder relative flex flex-row w-full h-full font-sans bg-white dark:bg-[#1E1E1E] text-gray-800 dark:text-gray-200 select-none overflow-hidden">
			<FinderSidebar
				sidebarSections={sidebarSections}
				currentFolderId={currentFolderId}
				navigateTo={navigateTo}
			/>

			<div className="flex flex-col flex-1 min-w-0 h-full overflow-hidden">
				<FinderToolbar
					isTrashView={isTrashView}
					isApplicationsView={isApplicationsView}
					goBack={goBack}
					goForward={goForward}
					historyIndex={historyIndex}
					historyLength={history.length}
					viewMode={viewMode}
					setViewMode={setViewMode}
					breadcrumbs={breadcrumbs}
					selectedItem={selectedItem}
					searchQuery={searchQuery}
					setSearchQuery={setSearchQuery}
					setDialog={setDialog}
					setDialogInput={setDialogInput}
				/>

				{isApplicationsView && (
					<div className="flex items-center justify-between gap-3 px-4 py-2 bg-[#EFEFEF] dark:bg-[#242426] border-b border-gray-300/60 dark:border-white/10 text-xs shrink-0">
						<span className="text-gray-600 dark:text-gray-300 truncate">
							{statusToast ??
								'Drag any app to the Desktop or select one to create a Desktop alias.'}
						</span>
						{selectedItem?.aliasAppId && (
							<div className="flex items-center gap-2 shrink-0">
								<button
									type="button"
									onClick={() => {
										if (selectedItem.aliasAppId) handleOpenApp(selectedItem.aliasAppId);
									}}
									className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-white/12 text-gray-800 dark:text-gray-100 border border-black/10 dark:border-white/12 hover:bg-gray-100 dark:hover:bg-white/18 active:scale-[0.98] transition-all"
								>
									Open
								</button>
								<button
									type="button"
									onClick={() => handleMakeAliasOnDesktop(selectedItem)}
									className="px-2.5 py-1 rounded-md text-xs font-medium bg-ios-blue text-white hover:brightness-110 active:scale-[0.98] transition-all"
								>
									Make Alias on Desktop
								</button>
							</div>
						)}
					</div>
				)}

				{isTrashView && (
					<div className="flex items-center justify-between gap-3 px-4 py-2 bg-[#EFEFEF] dark:bg-[#242426] border-b border-gray-300/60 dark:border-white/10 text-xs shrink-0">
						<span className="text-gray-600 dark:text-gray-300 font-medium">
							{currentItems.length === 0
								? 'Trash is empty'
								: `${currentItems.length} ${currentItems.length === 1 ? 'item' : 'items'} in Trash`}
						</span>
						<div className="flex items-center gap-2">
							{selectedItem && (
								<button
									type="button"
									onClick={() => handleRestore(selectedItem)}
									className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-white/12 text-gray-800 dark:text-gray-100 border border-black/10 dark:border-white/12 hover:bg-gray-100 dark:hover:bg-white/18 active:scale-[0.98] transition-all"
								>
									Put Back
								</button>
							)}
							<button
								type="button"
								disabled={currentItems.length === 0}
								onClick={() => setDialog({ type: 'emptyTrash' })}
								className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-white/12 text-gray-800 dark:text-gray-100 border border-black/10 dark:border-white/12 hover:bg-gray-100 dark:hover:bg-white/18 disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] transition-all"
							>
								Empty
							</button>
						</div>
					</div>
				)}

				<FinderContent
					isTrashView={isTrashView}
					isApplicationsView={isApplicationsView}
					currentItems={currentItems}
					viewMode={viewMode}
					selectedItemId={selectedItemId}
					setSelectedItemId={setSelectedItemId}
					navigateTo={navigateTo}
					setDialog={setDialog}
					onOpenApp={handleOpenApp}
					selectedItem={selectedItem}
				/>
			</div>

			<FinderModals
				isTrashView={isTrashView}
				dialog={dialog}
				dialogInput={dialogInput}
				setDialogInput={setDialogInput}
				setDialog={setDialog}
				dialogError={dialogError}
				handleCreateFolder={handleCreateFolder}
				handleCreateFile={handleCreateFile}
				handleRename={handleRename}
				handleDelete={handleDelete}
				handleEmptyTrash={handleEmptyTrash}
			/>
		</div>
	);
}
