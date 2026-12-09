'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCloudStore } from '@/stores/cloud';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import type { SharedNoteRecord } from '@/utils/ilmiCloud/protocol';
import { useNotes } from './hooks/useNotes';
import NoteList from './components/NoteList';
import NoteDetail from './components/NoteDetail';
import SharedNoteDetail from './components/SharedNoteDetail';
import DeleteAlert from './components/DeleteAlert';
import type { Note } from './types';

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
		importLocalNote,
		updateCurrentNote,
		toggleSelectionMode,
		requestDeleteSelected,
		requestDeleteCurrent,
		cancelDelete,
		confirmDelete,
	} = useNotes();

	const sharedNotes = useCloudStore(s => s.sharedNotes);
	const cloudConfigured = useCloudStore(s => s.configured);
	const createSharedNote = useCloudStore(s => s.createSharedNote);
	const refreshSharedNotes = useCloudStore(s => s.refreshSharedNotes);

	const [activeSharedId, setActiveSharedId] = useState<string | null>(null);
	const [shareError, setShareError] = useState<string | null>(null);
	const [sharing, setSharing] = useState(false);
	const [hasNavigated, setHasNavigated] = useState(false);

	useEffect(() => {
		if (cloudConfigured) {
			void refreshSharedNotes();
		}
	}, [cloudConfigured, refreshSharedNotes]);

	const filteredSharedNotes = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return sharedNotes;
		return sharedNotes.filter(
			n =>
				n.title.toLowerCase().includes(q) ||
				n.content.toLowerCase().includes(q) ||
				n.updatedByHandle.toLowerCase().includes(q)
		);
	}, [sharedNotes, searchQuery]);

	const activeSharedNote = useMemo(
		() => (activeSharedId ? (sharedNotes.find(n => n.id === activeSharedId) ?? null) : null),
		[activeSharedId, sharedNotes]
	);

	const handleSelectLocalNote = (note: Note) => {
		setHasNavigated(true);
		setActiveSharedId(null);
		setShareError(null);
		handleNoteClick(note);
	};

	const handleSelectSharedNote = (sn: SharedNoteRecord) => {
		setHasNavigated(true);
		setActiveSharedId(sn.id);
		setShareError(null);
		setShowFormatToolbar(false);
	};

	const handleCreateLocal = () => {
		setHasNavigated(true);
		setActiveSharedId(null);
		setShareError(null);
		createNewNote();
	};

	const handleCreateShared = async (title = 'Untitled Shared Note', content = '') => {
		if (sharing) return;
		setShareError(null);
		setSharing(true);
		try {
			const res = await createSharedNote(title, content);
			if (!res.ok || !res.record) {
				setShareError(res.error ?? 'Could not create shared note.');
				return;
			}
			setHasNavigated(true);
			setActiveSharedId(res.record.id);
			setShowFormatToolbar(false);
		} finally {
			setSharing(false);
		}
	};

	const handleShareLocalNote = (note: Note) => {
		void handleCreateShared(note.title || 'Shared Note', note.content);
	};

	const isDetailVisibleMobile = view === 'detail' || activeSharedNote !== null;

	const handleEdgeBack = useCallback(() => {
		setHasNavigated(true);
		setActiveSharedId(null);
		handleBack();
	}, [handleBack]);

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: mounted && isDetailVisibleMobile,
		onBack: handleEdgeBack,
	});

	if (!mounted) return null;

	return (
		<div className="notes-app @container relative w-full h-full overflow-hidden font-sans">
			<div className="w-full h-full flex flex-col overflow-hidden transition-colors duration-300 bg-[#f2f2f7] dark:bg-black @xl:bg-white dark:@xl:bg-[#1e1e20] text-black dark:text-white">
				{(storageCorrupted || saveFailed || shareError) && (
					<div
						role="alert"
						className="mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 shrink-0 flex items-center justify-between gap-2"
					>
						<span>
							{shareError
								? shareError
								: storageCorrupted
									? 'Stored notes data is corrupted. Showing default notes without overwriting your saved data.'
									: 'Could not save notes. Storage may be unavailable — changes will be lost on reload.'}
						</span>
						{shareError && (
							<button
								type="button"
								onClick={() => setShareError(null)}
								className="font-semibold underline shrink-0"
							>
								Dismiss
							</button>
						)}
					</div>
				)}

				<div className="flex-1 flex flex-col @xl:flex-row min-h-0 overflow-hidden">
					{/* List Pane: full width on compact when list active, persistent sidebar on @xl+ */}
					<div
						className={`${
							!isDetailVisibleMobile
								? hasNavigated
									? 'flex ios-push-left'
									: 'flex'
								: 'hidden @xl:flex'
						} flex-col w-full @xl:w-[272px] @3xl:w-[300px] @xl:border-r @xl:border-black/10 dark:@xl:border-white/10 shrink-0 h-full overflow-hidden`}
					>
						<NoteList
							notes={notes}
							todayNotes={todayNotes}
							previousNotes={previousNotes}
							sharedNotes={filteredSharedNotes}
							activeSharedNoteId={activeSharedNote?.id ?? null}
							cloudConfigured={cloudConfigured}
							activeNoteId={activeSharedNote ? null : (currentNote?.id ?? null)}
							searchQuery={searchQuery}
							setSearchQuery={setSearchQuery}
							selectionMode={selectionMode}
							toggleSelectionMode={toggleSelectionMode}
							selectedCount={selectedCount}
							handleNoteClick={handleSelectLocalNote}
							onSharedNoteClick={handleSelectSharedNote}
							onCreateSharedNote={() => void handleCreateShared()}
							createNewNote={handleCreateLocal}
							deleteSelectedNotes={requestDeleteSelected}
						/>
					</div>

					{/* Detail Pane: Shared Note editor OR local NoteDetail */}
					<div
						{...edgeSwipeBack}
						className={`${
							isDetailVisibleMobile ? 'flex ios-push-right' : 'hidden @xl:flex'
						} flex-col flex-1 min-w-0 h-full overflow-hidden`}
					>
						{activeSharedNote ? (
							<SharedNoteDetail
								note={activeSharedNote}
								showFormatToolbar={showFormatToolbar}
								setShowFormatToolbar={setShowFormatToolbar}
								onBack={() => {
									setHasNavigated(true);
									setActiveSharedId(null);
									handleBack();
								}}
								onCopyToLocal={(t, c) => {
									setActiveSharedId(null);
									importLocalNote(t, c);
								}}
								onDeleted={() => setActiveSharedId(null)}
							/>
						) : (
							<NoteDetail
								currentNote={currentNote}
								showFormatToolbar={showFormatToolbar}
								setShowFormatToolbar={setShowFormatToolbar}
								handleBack={() => {
									setHasNavigated(true);
									handleBack();
								}}
								updateCurrentNote={updateCurrentNote}
								onCreateNote={handleCreateLocal}
								onDeleteNote={requestDeleteCurrent}
								onShareNote={handleShareLocalNote}
								sharing={sharing}
							/>
						)}
					</div>
				</div>
			</div>

			<DeleteAlert
				isOpen={showDeleteAlert}
				count={deleteCount}
				onCancel={cancelDelete}
				onDelete={confirmDelete}
			/>
		</div>
	);
}
