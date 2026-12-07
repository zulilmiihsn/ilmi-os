'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Note, NoteView } from '../types';
import { generateId } from '../../../../utils/id';
import { appStorage } from '../../../../utils/storage';
import {
	LEGACY_NOTES_STORAGE_KEY,
	NOTES_STORAGE_KEY,
	decodeNotes,
	readLegacyNotes,
	resolveInitialNotes,
	type NotesLoadInput,
	type NotesLoadResult,
} from './notesStorage';

export {
	decodeNotes,
	readLegacyNotes,
	resolveInitialNotes,
	type NotesLoadInput,
	type NotesLoadResult,
};

export function useNotes() {
	const [notes, setNotes] = useState<Note[]>([]);
	const [view, setView] = useState<NoteView>('list');
	const [currentNote, setCurrentNote] = useState<Note | null>(null);
	const [searchQuery, setSearchQuery] = useState('');
	const [selectionMode, setSelectionMode] = useState(false);
	const [mounted, setMounted] = useState(false);
	const [showFormatToolbar, setShowFormatToolbar] = useState(false);
	const [deleteMode, setDeleteMode] = useState<'selected' | 'current' | null>(null);
	const [saveFailed, setSaveFailed] = useState(false);
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	// When the destination holds invalid data, lock out writes so fallback content
	// or subsequent edits never overwrite the only recoverable copy.
	const skipInitialSave = useRef(false);
	const storageCorruptedRef = useRef(false);

	// Load notes on mount
	useEffect(() => {
		const stored = appStorage.load<unknown>(NOTES_STORAGE_KEY, null);
		let destinationPresent = false;
		try {
			destinationPresent = window.localStorage.getItem(NOTES_STORAGE_KEY) !== null;
		} catch {
			destinationPresent = false;
		}
		const result = resolveInitialNotes({
			stored,
			destinationPresent,
			readLegacy: readLegacyNotes,
			save: nextNotes => appStorage.save(NOTES_STORAGE_KEY, nextNotes),
			loadVerify: () => appStorage.load<unknown>(NOTES_STORAGE_KEY, null),
		});
		setNotes(result.notes);
		// Pre-select the first note for desktop split view while keeping view === 'list'
		// so compact/mobile stays on the list screen until a note is tapped.
		setCurrentNote(result.notes[0] ?? null);
		skipInitialSave.current = result.skipInitialSave;
		storageCorruptedRef.current = result.storageCorrupted;
		setStorageCorrupted(result.storageCorrupted);
		if (result.removeLegacy) {
			try {
				window.localStorage.removeItem(LEGACY_NOTES_STORAGE_KEY);
			} catch {
				// Keep the legacy source when it cannot be removed; skip the
				// first autosave like a failed verification.
				skipInitialSave.current = true;
			}
		}
		setMounted(true);
	}, []);

	// Auto-save to localStorage (empty collections are valid and must persist)
	useEffect(() => {
		if (!mounted) return;
		if (storageCorruptedRef.current) {
			if (skipInitialSave.current) {
				skipInitialSave.current = false;
				return;
			}
			setSaveFailed(true);
			return;
		}
		if (skipInitialSave.current) {
			skipInitialSave.current = false;
			return;
		}
		setSaveFailed(!appStorage.save(NOTES_STORAGE_KEY, notes));
	}, [notes, mounted]);

	// Cross-tab live sync via native storage events
	useEffect(() => {
		if (!mounted) return;
		const handleStorage = (event: StorageEvent) => {
			if (event.key !== null && event.key !== NOTES_STORAGE_KEY) return;
			let destinationPresent = false;
			try {
				destinationPresent = window.localStorage.getItem(NOTES_STORAGE_KEY) !== null;
			} catch {
				return;
			}
			const stored = appStorage.load<unknown>(NOTES_STORAGE_KEY, null);
			const result = resolveInitialNotes({
				stored,
				destinationPresent,
				readLegacy: () => null,
				save: () => false,
				loadVerify: () => null,
			});
			skipInitialSave.current = true;
			storageCorruptedRef.current = result.storageCorrupted;
			setStorageCorrupted(result.storageCorrupted);
			if (!result.storageCorrupted) {
				setSaveFailed(false);
			}
			const nextNotes = [...result.notes];
			setNotes(nextNotes);
			setCurrentNote(prev => {
				if (!prev) return nextNotes[0] ?? null;
				return nextNotes.find(n => n.id === prev.id) ?? nextNotes[0] ?? null;
			});
		};
		window.addEventListener('storage', handleStorage);
		return () => window.removeEventListener('storage', handleStorage);
	}, [mounted]);

	// Actions
	const handleNoteClick = useCallback(
		(note: Note) => {
			if (selectionMode) {
				setNotes(prev => prev.map(n => (n.id === note.id ? { ...n, selected: !n.selected } : n)));
			} else {
				setCurrentNote(note);
				setView('detail');
				setShowFormatToolbar(false);
			}
		},
		[selectionMode]
	);

	const handleBack = useCallback(() => {
		setView('list');
		setCurrentNote(null);
		setShowFormatToolbar(false);
	}, []);

	const createNewNote = useCallback(() => {
		const newNote: Note = {
			id: generateId('note'),
			title: '',
			content: '',
			date: new Date(),
			folder: 'Notes',
			selected: false,
		};
		setNotes(prev => [newNote, ...prev]);
		setCurrentNote(newNote);
		setView('detail');
		setShowFormatToolbar(false);
	}, []);

	const importLocalNote = useCallback((title: string, content: string) => {
		const newNote: Note = {
			id: generateId('note'),
			title,
			content,
			date: new Date(),
			folder: 'Notes',
			selected: false,
		};
		setNotes(prev => [newNote, ...prev]);
		setCurrentNote(newNote);
		setView('detail');
		setShowFormatToolbar(false);
	}, []);

	const updateCurrentNote = useCallback(
		(updates: Partial<Note>) => {
			if (!currentNote) return;
			const updated = { ...currentNote, ...updates, date: new Date() };
			setCurrentNote(updated);
			setNotes(prev => prev.map(n => (n.id === currentNote.id ? updated : n)));
		},
		[currentNote]
	);

	const toggleSelectionMode = useCallback(() => {
		if (selectionMode) {
			setSelectionMode(false);
			setNotes(curr => curr.map(n => ({ ...n, selected: false })));
		} else {
			setSelectionMode(true);
		}
	}, [selectionMode]);

	const requestDeleteSelected = useCallback(() => {
		if (notes.some(n => n.selected)) {
			setDeleteMode('selected');
		}
	}, [notes]);

	const requestDeleteCurrent = useCallback(() => {
		if (currentNote) {
			setDeleteMode('current');
		}
	}, [currentNote]);

	const cancelDelete = useCallback(() => {
		setDeleteMode(null);
	}, []);

	const confirmDelete = useCallback(() => {
		if (deleteMode === 'current' && currentNote) {
			const remaining = notes.filter(n => n.id !== currentNote.id);
			setNotes(remaining);
			setCurrentNote(remaining[0] ?? null);
			setView('list');
			setShowFormatToolbar(false);
		} else {
			const remaining = notes.filter(n => !n.selected);
			setNotes(remaining);
			if (currentNote && !remaining.some(n => n.id === currentNote.id)) {
				setCurrentNote(remaining[0] ?? null);
			}
			setSelectionMode(false);
		}
		setDeleteMode(null);
	}, [deleteMode, currentNote, notes]);

	// Filtered notes
	const filteredNotes = useMemo(() => {
		if (!searchQuery.trim()) return notes;
		const query = searchQuery.toLowerCase().trim();
		return notes.filter(
			n =>
				(n.title?.toLowerCase() || '').includes(query) ||
				(n.content?.toLowerCase() || '').includes(query)
		);
	}, [notes, searchQuery]);

	// Grouping
	const todayNotes = useMemo(() => {
		const today = new Date();
		return filteredNotes.filter(n => {
			if (!n.date) return false;
			try {
				return (
					n.date.getDate() === today.getDate() &&
					n.date.getMonth() === today.getMonth() &&
					n.date.getFullYear() === today.getFullYear()
				);
			} catch {
				return false;
			}
		});
	}, [filteredNotes]);

	const previousNotes = useMemo(() => {
		return filteredNotes.filter(n => !todayNotes.includes(n));
	}, [filteredNotes, todayNotes]);

	const selectedCount = useMemo(() => {
		return notes.filter(n => n.selected).length;
	}, [notes]);

	const showDeleteAlert = deleteMode !== null;
	const deleteCount = deleteMode === 'current' ? 1 : selectedCount;

	return {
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
	};
}
