import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	cancelSnapAppContainer,
	cancelTopPanelRelease,
	releaseTopPanel,
	resetAppContainerStyles,
	snapAppContainerOpen,
	trackTopPanelPull,
} from './gestureHelpers';

interface MockStyle {
	transition: string;
	transform: string;
	transformOrigin: string;
	opacity: string;
	visibility: string;
	pointerEvents: string;
	borderRadius: string;
	willChange: string;
	webkitBackdropFilter: string;
	backdropFilter: string;
	backgroundColor: string;
}

function createMockDiv(options?: {
	ariaHidden?: string | null;
	ccBackdrop?: boolean;
	previousElementSibling?: HTMLElement | null;
}): {
	el: HTMLDivElement;
	style: MockStyle;
	styleOrder: string[];
} {
	const styleOrder: string[] = [];
	const backing: MockStyle = {
		transition: '',
		transform: '',
		transformOrigin: '',
		opacity: '',
		visibility: '',
		pointerEvents: '',
		borderRadius: '',
		willChange: '',
		webkitBackdropFilter: '',
		backdropFilter: '',
		backgroundColor: '',
	};
	const style = new Proxy(backing, {
		set(target, prop: keyof MockStyle, value: string) {
			styleOrder.push(String(prop));
			target[prop] = value;
			return true;
		},
	});
	const el = Object.assign(Object.create(HTMLElement.prototype) as HTMLDivElement, {
		style,
		dataset: options?.ccBackdrop ? { ccBackdrop: 'true' } : {},
		previousElementSibling: options?.previousElementSibling ?? null,
		getAttribute: (name: string) => (name === 'aria-hidden' ? (options?.ariaHidden ?? null) : null),
	});
	return { el, style: backing, styleOrder };
}

class FakeHTMLElement {}

describe('gestureHelpers', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.stubGlobal('HTMLElement', FakeHTMLElement);
		vi.stubGlobal('window', { innerHeight: 844, innerWidth: 390 });
		vi.stubGlobal('navigator', { vibrate: vi.fn() });
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	describe('snapAppContainerOpen & cancelSnapAppContainer', () => {
		it('does nothing when isAnimatingCloseRef is already true', () => {
			const { el, style } = createMockDiv();
			style.transform = 'translate3d(0, 80%, 0) scale(0.7)';
			style.opacity = '0';

			snapAppContainerOpen(el, { current: true });
			vi.advanceTimersByTime(400);

			expect(style.transform).toBe('translate3d(0, 80%, 0) scale(0.7)');
			expect(style.opacity).toBe('0');
		});

		it('does not clear styles if a close animation starts before the 300ms timer fires', () => {
			const { el, style } = createMockDiv();
			const isAnimatingCloseRef = { current: false };

			snapAppContainerOpen(el, isAnimatingCloseRef);
			expect(style.transform).toBe('translate3d(0, 0, 0) scale(1)');
			expect(style.opacity).toBe('1');

			// Close starts mid-snap
			isAnimatingCloseRef.current = true;
			style.transform = 'translate3d(10px, 20px, 0) scale(0.1)';
			style.opacity = '0';

			vi.advanceTimersByTime(350);

			expect(style.transform).toBe('translate3d(10px, 20px, 0) scale(0.1)');
			expect(style.opacity).toBe('0');
		});

		it('clears inline styles after 300ms when not closing', () => {
			const { el, style } = createMockDiv();
			style.borderRadius = '32px';

			snapAppContainerOpen(el, { current: false });
			expect(style.transition).toContain('transform 0.3s');
			expect(style.borderRadius).toBe('');

			vi.advanceTimersByTime(300);

			expect(style.transition).toBe('');
			expect(style.transform).toBe('');
			expect(style.opacity).toBe('');
			expect(style.borderRadius).toBe('');
		});

		it('cancels pending snap cleanup when cancelSnapAppContainer is called', () => {
			const { el, style } = createMockDiv();
			snapAppContainerOpen(el, { current: false });

			cancelSnapAppContainer(el);
			style.transform = 'translate3d(0, -40%, 0) scale(0.85)';

			vi.advanceTimersByTime(400);

			expect(style.transform).toBe('translate3d(0, -40%, 0) scale(0.85)');
		});

		it('handles null and undefined safely in cancelSnapAppContainer', () => {
			expect(() => cancelSnapAppContainer(null)).not.toThrow();
			expect(() => cancelSnapAppContainer(undefined)).not.toThrow();
		});
	});

	describe('resetAppContainerStyles', () => {
		it('clears all inline styles including visibility and cancels pending snap timer', () => {
			const { el, style } = createMockDiv();
			snapAppContainerOpen(el, { current: false });

			style.transition = 'transform 0.34s';
			style.transform = 'translate3d(0, 80%, 0)';
			style.transformOrigin = '0 0';
			style.opacity = '0';
			style.visibility = 'hidden';
			style.pointerEvents = 'none';
			style.borderRadius = '110px';
			style.willChange = 'transform, opacity';

			resetAppContainerStyles(el);

			expect(style.transition).toBe('');
			expect(style.transform).toBe('');
			expect(style.transformOrigin).toBe('');
			expect(style.opacity).toBe('');
			expect(style.visibility).toBe('');
			expect(style.pointerEvents).toBe('');
			expect(style.borderRadius).toBe('');
			expect(style.willChange).toBe('');

			// Re-set a style and verify cancelled snap timer does not wipe it
			style.transform = 'translate3d(0, -10px, 0)';
			vi.advanceTimersByTime(400);
			expect(style.transform).toBe('translate3d(0, -10px, 0)');
		});
	});

	describe('releaseTopPanel & cancelTopPanelRelease', () => {
		it('cancels a pending open timer via cancelTopPanelRelease', () => {
			const { el: panel, style } = createMockDiv({ ariaHidden: 'false' });

			releaseTopPanel(panel, true, () => true);
			expect(style.transform).toBe('translate3d(0, 0%, 0)');

			cancelTopPanelRelease(panel);
			style.transform = 'translate3d(0, -200px, 0)';

			vi.advanceTimersByTime(400);
			expect(style.transform).toBe('translate3d(0, -200px, 0)');
		});

		it('cancels a previous releaseTopPanel timer when a new pull or release starts', () => {
			const { el: panel, style } = createMockDiv({ ariaHidden: 'true' });

			releaseTopPanel(panel, false, () => false);
			vi.advanceTimersByTime(150);

			// User starts pulling panel down again before the 300ms close timer expires
			trackTopPanelPull(panel, 200);
			const trackedTransform = style.transform;

			vi.advanceTimersByTime(250);
			expect(style.transform).toBe(trackedTransform);
			expect(style.visibility).toBe('visible');
		});

		it('sets webkitBackdropFilter before backdropFilter matching utilities.css blur(22px) saturate(200%)', () => {
			const backdrop = createMockDiv({ ccBackdrop: true });
			const panel = createMockDiv({
				ariaHidden: 'false',
				previousElementSibling: backdrop.el,
			});

			releaseTopPanel(panel.el, true, () => true);

			expect(backdrop.style.webkitBackdropFilter).toBe('blur(22px) saturate(200%)');
			expect(backdrop.style.backdropFilter).toBe('blur(22px) saturate(200%)');
			const webkitIdx = backdrop.styleOrder.indexOf('webkitBackdropFilter');
			const stdIdx = backdrop.styleOrder.indexOf('backdropFilter');
			expect(webkitIdx).toBeGreaterThanOrEqual(0);
			expect(webkitIdx).toBeLessThan(stdIdx);

			// After 350ms timer fires while still open, inline overrides clear cleanly
			vi.advanceTimersByTime(350);
			expect(backdrop.style.webkitBackdropFilter).toBe('');
			expect(backdrop.style.backdropFilter).toBe('');
			expect(panel.style.transform).toBe('');
		});

		it('skips cleanup when panel state flipped before the release timer completes', () => {
			let openState = true;
			const { el: panel, style } = createMockDiv({ ariaHidden: 'false' });

			releaseTopPanel(panel, true, () => openState);
			openState = false;
			style.transform = 'translate3d(0, -50%, 0)';

			vi.advanceTimersByTime(350);
			expect(style.transform).toBe('translate3d(0, -50%, 0)');
		});
	});
});
