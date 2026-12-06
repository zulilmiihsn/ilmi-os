'use client';

import { useNotes } from './hooks/useNotes';
import NoteList from './components/NoteList';
import NoteDetail from './components/NoteDetail';
import DeleteAlert from './components/DeleteAlert';

export default function Notes() {
	const {
		mounted,
		saveFailed,
		storageCorrupted,
		notes,
		view,
		currentNote,
		searchQuery,
		setSearchQuery,
		selectionMode,
		showFormatToolbar,
		setShowFormatToolbar,
		showDeleteAlert,
		deleteCount,
		selectedCount,
		todayNotes,
		previousNotes,
		handleNoteClick,
		handleBack,
		createNewNote,
		updateCurrentNote,
		toggleSelectionMode,
		requestDeleteSelected,
		requestDeleteCurrent,
		cancelDelete,
		confirmDelete,
	} = useNotes();

	if (!mounted) return null;

	return (
		<div className="notes-app @container relative w-full h-full overflow-hidden font-sans">
			<div className="w-full h-full flex flex-col overflow-hidden transition-colors duration-300 bg-[#f2f2f7] dark:bg-black @xl:bg-white dark:@xl:bg-[#1e1e20] text-black dark:text-white">
				{(storageCorrupted || saveFailed) && (
					<div
						role="alert"
						className="mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 shrink-0"
					>
						{storageCorrupted
							? 'Stored notes data is corrupted. Showing default notes without overwriting your saved data.'
							: 'Could not save notes. Storage may be unavailable — changes will be lost on reload.'}
					</div>
				)}

				<div className="flex-1 flex flex-col @xl:flex-row min-h-0 overflow-hidden">
					{/* List Pane: full width on compact when view === 'list', persistent sidebar on @xl+ */}
					<div
						className={`${
							view === 'list' ? 'flex' : 'hidden @xl:flex'
						} flex-col w-full @xl:w-[272px] @3xl:w-[300px] @xl:border-r @xl:border-black/10 dark:@xl:border-white/10 shrink-0 h-full overflow-hidden`}
					>
						<NoteList
							notes={notes}
							todayNotes={todayNotes}
							previousNotes={previousNotes}
							activeNoteId={currentNote?.id ?? null}
							searchQuery={searchQuery}
							setSearchQuery={setSearchQuery}
							selectionMode={selectionMode}
							toggleSelectionMode={toggleSelectionMode}
							selectedCount={selectedCount}
							handleNoteClick={handleNoteClick}
							createNewNote={createNewNote}
							deleteSelectedNotes={requestDeleteSelected}
						/>
					</div>

					{/* Detail Pane: full width on compact when view === 'detail', side-by-side on @xl+ */}
					<div
						className={`${
							view === 'detail' ? 'flex' : 'hidden @xl:flex'
						} flex-col flex-1 min-w-0 h-full overflow-hidden`}
					>
						<NoteDetail
							currentNote={currentNote}
							showFormatToolbar={showFormatToolbar}
							setShowFormatToolbar={setShowFormatToolbar}
							handleBack={handleBack}
							updateCurrentNote={updateCurrentNote}
							onCreateNote={createNewNote}
							onDeleteNote={requestDeleteCurrent}
						/>
					</div>
				</div>
			</div>

			{showDeleteAlert && (
				<DeleteAlert count={deleteCount} onCancel={cancelDelete} onDelete={confirmDelete} />
			)}
		</div>
	);
}
