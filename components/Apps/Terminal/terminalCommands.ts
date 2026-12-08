import {
	loadFileSystem,
	createFolder as fsCreateFolder,
	createFile as fsCreateFile,
	deleteItem as fsDeleteItem,
	updateFileContent as fsUpdateFileContent,
	getBreadcrumbs,
	formatFileSize,
	type FileItem,
} from '@/utils/fileSystem';
import { parseTerminalInput } from './terminalInput';

export const TERMINAL_COMMANDS = [
	'help',
	'ls',
	'cd',
	'pwd',
	'mkdir',
	'touch',
	'cat',
	'rm',
	'echo',
	'clear',
	'whoami',
	'date',
	'uname',
] as const;

export interface OutputLine {
	id: string;
	text: string;
	type?: 'command' | 'output' | 'error' | 'success' | 'info';
}

export interface TerminalCommandContext {
	currentFolderId: string | null;
	shellUser?: string;
	addOutput: (text: string, type?: OutputLine['type']) => void;
	setCurrentFolderId: (id: string | null) => void;
	clearOutputs: () => void;
}

type PathResolution =
	| { kind: 'folder'; folderId: string | null }
	| { kind: 'file'; item: FileItem }
	| { kind: 'not-a-directory'; name: string }
	| { kind: 'not-found' };

function resolvePathTarget(
	rawPath: string,
	currentFolderId: string | null,
	items: readonly FileItem[],
	shellUser: string
): PathResolution {
	const trimmed = rawPath.trim();
	if (!trimmed || trimmed === '.') {
		return { kind: 'folder', folderId: currentFolderId };
	}
	if (trimmed === '~' || trimmed === '/') {
		return { kind: 'folder', folderId: null };
	}

	let folderId: string | null = currentFolderId;
	let rest = trimmed;

	const homePrefix = `/Users/${shellUser}`;
	if (rest === homePrefix || rest === `${homePrefix}/`) {
		return { kind: 'folder', folderId: null };
	}
	if (rest.startsWith(`${homePrefix}/`)) {
		folderId = null;
		rest = rest.slice(homePrefix.length + 1);
	} else if (rest.startsWith('~/')) {
		folderId = null;
		rest = rest.slice(2);
	} else if (rest.startsWith('/')) {
		folderId = null;
		rest = rest.slice(1);
	}

	const segments = rest.split('/').filter(seg => seg.length > 0);
	for (let idx = 0; idx < segments.length; idx += 1) {
		const seg = segments[idx];
		if (!seg || seg === '.') continue;
		if (seg === '..') {
			if (folderId !== null) {
				const current = items.find(i => i.id === folderId);
				folderId = current?.parentId ?? null;
			}
			continue;
		}

		const match = items.find(
			i => i.parentId === folderId && i.name.toLowerCase() === seg.toLowerCase()
		);
		if (!match) {
			return { kind: 'not-found' };
		}
		if (match.type === 'file') {
			if (idx === segments.length - 1) {
				return { kind: 'file', item: match };
			}
			return { kind: 'not-a-directory', name: match.name };
		}
		folderId = match.id;
	}

	return { kind: 'folder', folderId };
}

function formatLongLsDate(isoDate?: string): string {
	const date = isoDate ? new Date(isoDate) : new Date();
	if (Number.isNaN(date.getTime())) return 'Jan  1 00:00';
	const months = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec',
	];
	const month = months[date.getMonth()] ?? 'Jan';
	const day = String(date.getDate()).padStart(2, ' ');
	const hh = String(date.getHours()).padStart(2, '0');
	const mm = String(date.getMinutes()).padStart(2, '0');
	return `${month} ${day} ${hh}:${mm}`;
}

function formatLongLsRow(item: FileItem, user: string): string {
	const perms = item.type === 'folder' ? 'drwxr-xr-x' : '-rw-r--r--';
	const sizeText = (item.type === 'folder' ? '0B' : formatFileSize(item.size || 0)).padStart(7);
	const dateText = formatLongLsDate(item.modified);
	const displayName = item.type === 'folder' ? `${item.name}/` : item.name;
	return `${perms}  1 ${user}  staff ${sizeText} ${dateText} ${displayName}`;
}

export function runTerminalCommand(cmd: string, ctx: TerminalCommandContext): void {
	const { currentFolderId, addOutput, setCurrentFolderId, clearOutputs } = ctx;
	const user = ctx.shellUser && ctx.shellUser.trim().length > 0 ? ctx.shellUser.trim() : 'user';
	const parsed = parseTerminalInput(cmd);
	if (!parsed) return;
	const { command, args } = parsed;
	const fs = loadFileSystem();
	const currentItems = fs.items.filter(i => i.parentId === currentFolderId);

	switch (command.toLowerCase()) {
		case 'help':
			addOutput(
				'Available commands:\n' +
					'  ls [-la] [dir]  List directory contents\n' +
					'  cd <dir>        Change directory (cd .., cd ~, cd a/b)\n' +
					'  pwd             Print current working directory\n' +
					'  mkdir <name>    Create a new directory\n' +
					'  touch <name>    Create a file or update its timestamp\n' +
					'  cat <file>      Display file content\n' +
					'  rm <name>       Remove a file or directory\n' +
					'  echo <text>     Print text\n' +
					'  clear           Clear the terminal screen\n' +
					'  whoami          Print current user\n' +
					'  date            Display current date and time\n' +
					'  uname -a        System information',
				'info'
			);
			break;

		case 'ls': {
			let longFormat = false;
			let showAll = false;
			let rawTarget: string | undefined;
			let illegalOption: string | null = null;

			for (const arg of args) {
				if (arg.startsWith('-') && arg.length > 1) {
					for (let i = 1; i < arg.length; i += 1) {
						const ch = arg[i];
						if (ch === 'l') {
							longFormat = true;
						} else if (ch === 'a') {
							showAll = true;
						} else if (ch) {
							illegalOption = ch;
							break;
						}
					}
					if (illegalOption) break;
				} else if (rawTarget === undefined) {
					rawTarget = arg;
				}
			}

			if (illegalOption) {
				addOutput(`ls: illegal option -- ${illegalOption}\nusage: ls [-la] [file ...]`, 'error');
				break;
			}

			let listItems = currentItems;
			if (rawTarget !== undefined) {
				const resolved = resolvePathTarget(rawTarget, currentFolderId, fs.items, user);
				if (resolved.kind === 'not-found') {
					addOutput(`ls: ${rawTarget}: No such file or directory`, 'error');
					break;
				}
				if (resolved.kind === 'not-a-directory') {
					addOutput(`ls: ${rawTarget}: Not a directory`, 'error');
					break;
				}
				if (resolved.kind === 'file') {
					const singleLine = longFormat
						? formatLongLsRow(resolved.item, user)
						: `${resolved.item.name} (${formatFileSize(resolved.item.size || 0)})`;
					addOutput(singleLine, 'output');
					break;
				}
				listItems = fs.items.filter(i => i.parentId === resolved.folderId);
			}

			const visibleItems = showAll ? listItems : listItems.filter(i => !i.name.startsWith('.'));

			if (longFormat) {
				const lines: string[] = [];
				if (showAll) {
					const nowLabel = formatLongLsDate();
					lines.push(`drwxr-xr-x  1 ${user}  staff ${'0B'.padStart(7)} ${nowLabel} ./`);
					lines.push(`drwxr-xr-x  1 ${user}  staff ${'0B'.padStart(7)} ${nowLabel} ../`);
				}
				for (const item of visibleItems) {
					lines.push(formatLongLsRow(item, user));
				}
				if (lines.length === 0) {
					addOutput('(empty directory)', 'info');
					break;
				}
				addOutput(lines.join('\n'), 'output');
				break;
			}

			const entries: string[] = [];
			if (showAll) {
				entries.push('./', '../');
			}
			for (const item of visibleItems) {
				entries.push(
					item.type === 'folder'
						? `${item.name}/`
						: `${item.name} (${formatFileSize(item.size || 0)})`
				);
			}

			if (entries.length === 0) {
				addOutput('(empty directory)', 'info');
				break;
			}
			addOutput(entries.join('    '), 'success');
			break;
		}

		case 'pwd': {
			const crumbs = getBreadcrumbs(currentFolderId);
			const fullPath =
				`/Users/${user}` + (crumbs.length > 0 ? '/' + crumbs.map(c => c.name).join('/') : '');
			addOutput(fullPath, 'output');
			break;
		}

		case 'cd': {
			const target = args[0] || '~';
			const resolved = resolvePathTarget(target, currentFolderId, fs.items, user);
			if (resolved.kind === 'folder') {
				setCurrentFolderId(resolved.folderId);
			} else if (resolved.kind === 'file' || resolved.kind === 'not-a-directory') {
				addOutput(`cd: not a directory: ${target}`, 'error');
			} else {
				addOutput(`cd: no such file or directory: ${target}`, 'error');
			}
			break;
		}

		case 'mkdir': {
			const folderName = args[0];
			if (!folderName) {
				addOutput('usage: mkdir <directory_name>', 'error');
				break;
			}
			if (currentItems.some(i => i.name.toLowerCase() === folderName.toLowerCase())) {
				addOutput(`mkdir: cannot create directory '${folderName}': File exists`, 'error');
				break;
			}
			if (!fsCreateFolder(folderName, currentFolderId)) {
				addOutput(`mkdir: cannot create directory '${folderName}': storage unavailable`, 'error');
				break;
			}
			addOutput(`Created directory: ${folderName}`, 'success');
			break;
		}

		case 'touch': {
			const fileName = args[0];
			if (!fileName) {
				addOutput('usage: touch <file_name>', 'error');
				break;
			}
			const existing = currentItems.find(i => i.name.toLowerCase() === fileName.toLowerCase());
			if (existing) {
				if (existing.type === 'file') {
					if (!fsUpdateFileContent(existing.id, existing.content ?? '')) {
						addOutput(`touch: cannot update '${fileName}': storage unavailable`, 'error');
						break;
					}
					addOutput(`Updated file: ${existing.name}`, 'info');
				} else {
					addOutput(`Updated directory: ${existing.name}/`, 'info');
				}
				break;
			}
			if (!fsCreateFile(fileName, currentFolderId, '')) {
				addOutput(`touch: cannot create file '${fileName}': storage unavailable`, 'error');
				break;
			}
			addOutput(`Created file: ${fileName}`, 'success');
			break;
		}

		case 'cat': {
			const fileName = args[0];
			if (!fileName) {
				addOutput('usage: cat <file_name>', 'error');
				break;
			}
			const match = currentItems.find(
				i => i.type === 'file' && i.name.toLowerCase() === fileName.toLowerCase()
			);
			if (match) {
				addOutput(match.content || '(empty file)', 'output');
			} else {
				addOutput(`cat: ${fileName}: No such file or directory`, 'error');
			}
			break;
		}

		case 'rm': {
			const targetName = args[0];
			if (!targetName) {
				addOutput('usage: rm <name>', 'error');
				break;
			}
			const match = currentItems.find(i => i.name.toLowerCase() === targetName.toLowerCase());
			if (match) {
				if (!fsDeleteItem(match.id)) {
					addOutput(`rm: cannot remove '${targetName}': storage unavailable`, 'error');
					break;
				}
				addOutput(`Removed '${targetName}'`, 'success');
			} else {
				addOutput(`rm: ${targetName}: No such file or directory`, 'error');
			}
			break;
		}

		case 'clear':
			clearOutputs();
			break;

		case 'echo':
			addOutput(args.join(' '), 'output');
			break;

		case 'whoami':
			addOutput(`${user} (uid=501)`, 'output');
			break;

		case 'date':
			addOutput(new Date().toString(), 'output');
			break;

		case 'uname':
			addOutput('Darwin ilmi-mac.local 24.0.0 Darwin Kernel Version 24.0.0 x86_64', 'output');
			break;

		default:
			addOutput(`zsh: command not found: ${command}. Type "help" for commands.`, 'error');
			break;
	}
}
