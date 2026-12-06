export interface DebouncedFunction<T extends (...args: never[]) => unknown> {
	(...args: Parameters<T>): void;
	cancel: () => void;
}

/**
 * Debounce utility function
 * @param func - Function to debounce
 * @param wait - Delay in milliseconds
 * @returns Debounced function with cancel support
 */
export function debounce<T extends (...args: never[]) => unknown>(
	func: T,
	wait: number
): DebouncedFunction<T> {
	let timeout: ReturnType<typeof setTimeout> | null = null;

	const executedFunction = (...args: Parameters<T>) => {
		const later = () => {
			timeout = null;
			func(...args);
		};

		if (timeout) {
			clearTimeout(timeout);
		}
		timeout = setTimeout(later, wait);
	};

	executedFunction.cancel = () => {
		if (timeout) {
			clearTimeout(timeout);
			timeout = null;
		}
	};

	return executedFunction;
}
