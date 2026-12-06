import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	createFile,
	createFolder,
	loadFileSystem,
	resetFileSystem,
} from '../../../utils/fileSystem';
import { runTerminalCommand, type OutputLine } from './terminalCommands';

interface CapturedOutput {
	text: string;
	type: OutputLine['type'];
}

function createHarness(initialFolderId: string | null = null, shellUser?: string) {
	let currentFolderId: string | null = initialFolderId;
	const outputs: CapturedOutput[] = [];
	let cleared = false;

	const run = (cmd: string) => {
		runTerminalCommand(cmd, {
			currentFolderId,
			shellUser,
			addOutput: (text, type = 'output') => {
				outputs.push({ text, type });
			},
			setCurrentFolderId: id => {
				currentFolderId = id;
			},
			clearOutputs: () => {
				cleared = true;
				outputs.length = 0;
			},
		});
	};

	return {
		run,
		outputs,
		getFolderId: () => currentFolderId,
		wasCleared: () => cleared,
	};
}

describe('terminalCommands', () => {
	const holder = globalThis as unknown as { window?: unknown; localStorage?: Storage };
	const origWindow = holder.window;
	const origStorage = holder.localStorage;

	beforeEach(() => {
		const map = new Map<string, string>();
		const storage = {
			getItem: (k: string) => (map.has(k) ? (map.get(k) ?? null) : null),
			setItem: (k: string, v: string) => {
				map.set(k, v);
			},
			removeItem: (k: string) => {
				map.delete(k);
			},
			clear: () => map.clear(),
			key: (i: number) => Array.from(map.keys())[i] ?? null,
			get length() {
				return map.size;
			},
		} as unknown as Storage;
		holder.localStorage = storage;
		holder.window = {
			localStorage: storage,
			dispatchEvent: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		};
		resetFileSystem();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		holder.window = origWindow;
		holder.localStorage = origStorage;
	});

	it('matches shellUser in pwd and whoami with safe default user', () => {
		const defaultShell = createHarness(null);
		defaultShell.run('pwd');
		defaultShell.run('whoami');
		expect(defaultShell.outputs.map(o => o.text)).toEqual(['/Users/user', 'user (uid=501)']);

		const customShell = createHarness(null, 'ilmi');
		customShell.run('pwd');
		customShell.run('whoami');
		expect(customShell.outputs.map(o => o.text)).toEqual(['/Users/ilmi', 'ilmi (uid=501)']);

		customShell.run('cd Documents');
		customShell.run('pwd');
		expect(customShell.outputs[customShell.outputs.length - 1]?.text).toBe(
			'/Users/ilmi/Documents'
		);
	});

	it('supports ls flags (-l, -a, -la) and rejects unknown options', () => {
		const shell = createHarness(null, 'ilmi');
		createFile('.env', null, 'SECRET=1');

		shell.run('ls');
		const shortOut = shell.outputs[0]?.text ?? '';
		expect(shortOut).toContain('Documents/');
		expect(shortOut).not.toContain('.env');

		shell.outputs.length = 0;
		shell.run('ls -a');
		const allOut = shell.outputs[0]?.text ?? '';
		expect(allOut).toContain('./');
		expect(allOut).toContain('../');
		expect(allOut).toContain('.env');

		shell.outputs.length = 0;
		shell.run('ls -la');
		const longAllOut = shell.outputs[0]?.text ?? '';
		expect(longAllOut).toContain('drwxr-xr-x');
		expect(longAllOut).toContain('ilmi  staff');
		expect(longAllOut).toContain('.env');
		expect(longAllOut).toContain('Documents/');

		shell.outputs.length = 0;
		shell.run('ls -z');
		expect(shell.outputs[0]?.type).toBe('error');
		expect(shell.outputs[0]?.text).toContain('illegal option -- z');
	});

	it('navigates nested paths with cd a/b, ../, and ~/', () => {
		const docs = loadFileSystem().items.find(i => i.name === 'Documents' && i.parentId === null);
		expect(docs).toBeDefined();
		const nested = createFolder('Projects', docs?.id ?? null);
		expect(nested).not.toBeNull();
		const deep = createFolder('iLmi', nested?.id ?? null);
		expect(deep).not.toBeNull();

		const shell = createHarness(null, 'ilmi');
		shell.run('cd Documents/Projects/iLmi');
		expect(shell.getFolderId()).toBe(deep?.id);

		shell.run('pwd');
		expect(shell.outputs[0]?.text).toBe('/Users/ilmi/Documents/Projects/iLmi');

		shell.run('cd ../../');
		expect(shell.getFolderId()).toBe(docs?.id);

		shell.run('cd ~/Documents/Projects');
		expect(shell.getFolderId()).toBe(nested?.id);

		shell.outputs.length = 0;
		shell.run('cd nonexistent/path');
		expect(shell.outputs[0]?.type).toBe('error');
		expect(shell.getFolderId()).toBe(nested?.id);
	});

	it('updates existing file on touch without creating duplicate entries', () => {
		const shell = createHarness(null, 'ilmi');
		shell.run('touch notes.txt');
		expect(shell.outputs[0]?.type).toBe('success');

		const afterFirst = loadFileSystem().items.filter(
			i => i.parentId === null && i.name === 'notes.txt'
		);
		expect(afterFirst).toHaveLength(1);

		shell.outputs.length = 0;
		shell.run('touch notes.txt');
		expect(shell.outputs[0]?.type).toBe('info');
		expect(shell.outputs[0]?.text).toContain('notes.txt');

		const afterSecond = loadFileSystem().items.filter(
			i => i.parentId === null && i.name === 'notes.txt'
		);
		expect(afterSecond).toHaveLength(1);
	});
});
