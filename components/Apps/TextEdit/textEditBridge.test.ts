import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APPLICATIONS_FOLDER_ID, TRASH_FOLDER_ID, type FileItem } from '../../../utils/fileSystem';
import {
	OPEN_APP_EVENT,
	TEXTEDIT_APP_ID,
	TEXTEDIT_OPEN_EVENT,
	consumePendingTextEditFile,
	getDocumentStats,
	getEditableTextFiles,
	isEditableTextFile,
	makeUniqueFilename,
	normalizeDocumentFilename,
	requestOpenFileInTextEdit,
	subscribeTextEditOpen,
} from './textEditBridge';

type EventListenerFn = (event: Event) => void;

function createFakeWindow() {
	const listeners = new Map<string, Set<EventListenerFn>>();
	const dispatched: Array<{ type: string; detail: unknown }> = [];

	const fakeWindow = {
		addEventListener: (type: string, listener: EventListenerFn) => {
			let set = listeners.get(type);
			if (!set) {
				set = new Set();
				listeners.set(type, set);
			}
			set.add(listener);
		},
		removeEventListener: (type: string, listener: EventListenerFn) => {
			listeners.get(type)?.delete(listener);
		},
		dispatchEvent: (event: Event) => {
			const detail = (event as CustomEvent<unknown>).detail;
			dispatched.push({ type: event.type, detail });
			listeners.get(event.type)?.forEach(listener => listener(event));
			return true;
		},
	};

	return { fakeWindow, dispatched };
}

function makeFile(overrides: Partial<FileItem> = {}): FileItem {
	const now = '2026-01-01T00:00:00.000Z';
	return {
		id: 'file-1',
		name: 'notes.txt',
		type: 'file',
		parentId: 'folder-documents',
		created: now,
		modified: now,
		content: 'hello',
		...overrides,
	};
}

describe('textEditBridge', () => {
	const globalHolder = globalThis as unknown as Record<string, unknown>;
	let prevWindow: unknown;

	beforeEach(() => {
		prevWindow = globalHolder.window;
		consumePendingTextEditFile();
	});

	afterEach(() => {
		consumePendingTextEditFile();
		if (prevWindow === undefined) {
			delete globalHolder.window;
		} else {
			globalHolder.window = prevWindow;
		}
		vi.restoreAllMocks();
	});

	describe('getDocumentStats', () => {
		it('returns zeros for an empty string', () => {
			expect(getDocumentStats('')).toEqual({
				words: 0,
				characters: 0,
				lines: 0,
			});
		});

		it('counts words, characters, and lines across LF and CRLF line breaks', () => {
			expect(getDocumentStats('Hello world')).toEqual({
				words: 2,
				characters: 11,
				lines: 1,
			});

			expect(getDocumentStats('Line one\nLine two\r\nLine three')).toEqual({
				words: 6,
				characters: 29,
				lines: 3,
			});
		});

		it('counts whitespace-only input as zero words while preserving character and line counts', () => {
			expect(getDocumentStats('   \n\t  ')).toEqual({
				words: 0,
				characters: 7,
				lines: 2,
			});
		});
	});

	describe('pending file and bridge events', () => {
		it('stores pending fileId, consumes it once, and dispatches open events', () => {
			const { fakeWindow, dispatched } = createFakeWindow();
			globalHolder.window = fakeWindow;

			const received: string[] = [];
			const stop = subscribeTextEditOpen(fileId => {
				received.push(fileId);
			});

			requestOpenFileInTextEdit('file-welcome');

			expect(received).toEqual(['file-welcome']);
			expect(dispatched).toEqual([
				{ type: TEXTEDIT_OPEN_EVENT, detail: 'file-welcome' },
				{ type: OPEN_APP_EVENT, detail: TEXTEDIT_APP_ID },
			]);
			expect(consumePendingTextEditFile()).toBe('file-welcome');
			expect(consumePendingTextEditFile()).toBeNull();

			stop();
			requestOpenFileInTextEdit('file-next');
			expect(received).toEqual(['file-welcome']);
			expect(consumePendingTextEditFile()).toBe('file-next');
		});

		it('ignores blank fileIds', () => {
			const { fakeWindow, dispatched } = createFakeWindow();
			globalHolder.window = fakeWindow;

			requestOpenFileInTextEdit('   ');
			expect(dispatched).toEqual([]);
			expect(consumePendingTextEditFile()).toBeNull();
		});

		it('is safe when window is unavailable (SSR)', () => {
			delete globalHolder.window;

			const stop = subscribeTextEditOpen(() => {});
			expect(() => stop()).not.toThrow();

			requestOpenFileInTextEdit('file-ssr');
			expect(consumePendingTextEditFile()).toBe('file-ssr');
			expect(consumePendingTextEditFile()).toBeNull();
		});
	});

	describe('editable file filtering and filename helpers', () => {
		it('excludes folders, aliases, binary files, trashed items, and nested trashed items', () => {
			const trashedFolder = makeFile({
				id: 'folder-old',
				name: 'Old',
				type: 'folder',
				parentId: TRASH_FOLDER_ID,
				content: undefined,
			});
			const nestedTrashed = makeFile({
				id: 'file-nested-trash',
				name: 'secret.txt',
				parentId: trashedFolder.id,
			});
			const directTrashed = makeFile({
				id: 'file-direct-trash',
				name: 'trash.txt',
				parentId: TRASH_FOLDER_ID,
			});
			const appAlias = makeFile({
				id: 'alias-1',
				name: 'Calculator',
				aliasAppId: 'calculator',
				content: undefined,
			});
			const appFolderItem = makeFile({
				id: 'app-1',
				name: 'readme.txt',
				parentId: APPLICATIONS_FOLDER_ID,
			});
			const imageFile = makeFile({
				id: 'img-1',
				name: 'photo.png',
				content: 'binary-ish',
			});
			const validOlder = makeFile({
				id: 'file-a',
				name: 'alpha.md',
				modified: '2026-01-01T00:00:00.000Z',
				content: undefined,
			});
			const validNewer = makeFile({
				id: 'file-b',
				name: 'welcome.txt',
				modified: '2026-02-01T00:00:00.000Z',
			});

			const allItems = [
				trashedFolder,
				nestedTrashed,
				directTrashed,
				appAlias,
				appFolderItem,
				imageFile,
				validOlder,
				validNewer,
			];

			expect(isEditableTextFile(nestedTrashed, allItems)).toBe(false);
			expect(isEditableTextFile(imageFile, allItems)).toBe(false);
			expect(getEditableTextFiles(allItems).map(f => f.id)).toEqual(['file-b', 'file-a']);
		});

		it('normalizes and deduplicates new document filenames', () => {
			expect(normalizeDocumentFilename('  meeting notes  ')).toBe('meeting notes.txt');
			expect(normalizeDocumentFilename('readme.md')).toBe('readme.md');
			expect(normalizeDocumentFilename('   ///...   ')).toBeNull();

			expect(makeUniqueFilename('Untitled.txt', ['other.txt'])).toBe('Untitled.txt');
			expect(makeUniqueFilename('Untitled.txt', ['untitled.txt', 'Untitled 2.txt'])).toBe(
				'Untitled 3.txt'
			);
		});
	});
});
