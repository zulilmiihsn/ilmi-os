export interface MemoryStorageOptions {
	initial?: Record<string, string>;
	overrides?: Partial<Storage>;
	hostileGetter?: boolean;
	windowProps?: Record<string, unknown>;
}

export interface InstalledMemoryStorage {
	map: Map<string, string>;
	storage: Storage;
	restore: () => void;
}

/**
 * Create a `Storage` implementation whose every property/method throws `error`.
 * Useful for testing quota exhaustion and denied storage access paths.
 */
export function createThrowingStorage(
	error: Error = new DOMException('Quota exceeded', 'QuotaExceededError')
): Storage {
	const fail = (): never => {
		throw error;
	};
	return {
		get length(): number {
			return fail();
		},
		clear: fail,
		getItem: fail,
		key: fail,
		removeItem: fail,
		setItem: fail,
	};
}

/**
 * Install an in-memory `localStorage` and `window` shim on `globalThis` for unit tests.
 * Uses `map.get(k) ?? null` so empty strings round-trip faithfully, keeps `length` dynamic,
 * and restores the original global descriptors on `restore()`.
 */
export function installMemoryStorage(options?: MemoryStorageOptions): InstalledMemoryStorage {
	const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
	const prevWindowDesc = Object.getOwnPropertyDescriptor(globalThis, 'window');
	const hadLocalStorage = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
	const prevLocalStorageDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

	const map = new Map<string, string>(Object.entries(options?.initial ?? {}));
	const overrides = options?.overrides;

	const storage: Storage = {
		get length(): number {
			if (overrides && typeof overrides.length === 'number') {
				return overrides.length;
			}
			return map.size;
		},
		clear(): void {
			if (overrides?.clear) {
				overrides.clear();
				return;
			}
			map.clear();
		},
		getItem(key: string): string | null {
			if (overrides?.getItem) {
				return overrides.getItem(key);
			}
			return map.get(key) ?? null;
		},
		key(index: number): string | null {
			if (overrides?.key) {
				return overrides.key(index);
			}
			return Array.from(map.keys())[index] ?? null;
		},
		removeItem(key: string): void {
			if (overrides?.removeItem) {
				overrides.removeItem(key);
				return;
			}
			map.delete(key);
		},
		setItem(key: string, value: string): void {
			if (overrides?.setItem) {
				overrides.setItem(key, value);
				return;
			}
			map.set(key, String(value));
		},
	};

	if (options?.hostileGetter) {
		const denied = new DOMException('Storage access denied', 'SecurityError');
		const browserWindow: Record<string, unknown> = {};
		Object.defineProperty(browserWindow, 'localStorage', {
			configurable: true,
			enumerable: true,
			get() {
				throw denied;
			},
		});
		Object.defineProperty(globalThis, 'window', {
			configurable: true,
			writable: true,
			enumerable: true,
			value: browserWindow,
		});
		Object.defineProperty(globalThis, 'localStorage', {
			configurable: true,
			enumerable: true,
			get() {
				throw denied;
			},
		});
	} else {
		Object.defineProperty(globalThis, 'localStorage', {
			configurable: true,
			writable: true,
			enumerable: true,
			value: storage,
		});
		const windowValue = options?.windowProps
			? { localStorage: storage, ...options.windowProps }
			: globalThis;
		Object.defineProperty(globalThis, 'window', {
			configurable: true,
			writable: true,
			enumerable: true,
			value: windowValue,
		});
	}

	let restored = false;
	const restore = (): void => {
		if (restored) return;
		restored = true;
		if (hadWindow && prevWindowDesc) {
			Object.defineProperty(globalThis, 'window', prevWindowDesc);
		} else {
			Reflect.deleteProperty(globalThis, 'window');
		}
		if (hadLocalStorage && prevLocalStorageDesc) {
			Object.defineProperty(globalThis, 'localStorage', prevLocalStorageDesc);
		} else {
			Reflect.deleteProperty(globalThis, 'localStorage');
		}
	};

	return { map, storage, restore };
}
