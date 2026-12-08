'use client';

import { memo } from 'react';
import { Lock } from 'lucide-react';

export const LOCKSCREEN_CLOCK_FONT =
	"-apple-system, 'SF Pro Display', 'SF Pro Rounded', var(--font-geist-sans), sans-serif";

export function formatLockTime(date: Date): {
	hours: string;
	minutes: string;
	dateLabel: string;
} {
	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');
	const dateLabel = new Intl.DateTimeFormat('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
	}).format(date);
	return { hours, minutes, dateLabel };
}

interface LockScreenClockProps {
	now: Date;
	variant: 'macos' | 'ios';
	showLockIcon: boolean;
}

function LockScreenClock({ now, variant, showLockIcon }: LockScreenClockProps) {
	const { hours, minutes, dateLabel } = formatLockTime(now);
	const isIos = variant === 'ios';

	return (
		<div
			className={`${isIos ? 'mt-2' : 'mt-4'} flex flex-col items-center text-center pointer-events-none`}
		>
			{showLockIcon &&
				(isIos ? (
					<Lock
						aria-hidden="true"
						size={17}
						strokeWidth={2.2}
						style={{ color: 'rgba(255, 255, 255, 0.84)' }}
						className="mb-2"
					/>
				) : (
					<div
						style={{ color: 'rgba(255, 255, 255, 0.84)' }}
						className="mb-2 flex items-center justify-center"
					>
						<Lock aria-hidden="true" size={15} strokeWidth={2.2} />
					</div>
				))}
			<div
				style={{
					color: 'rgba(255, 255, 255, 0.88)',
					textShadow: '0 1px 10px rgba(0, 0, 0, 0.14)',
				}}
				className={
					isIos
						? 'text-[19px] font-semibold tracking-[-0.015em]'
						: 'text-[clamp(1.05rem,2vw,1.35rem)] font-semibold tracking-[-0.015em]'
				}
			>
				{dateLabel}
			</div>
			<div
				style={{
					fontFamily: LOCKSCREEN_CLOCK_FONT,
					fontFeatureSettings: '"case" 1, "tnum" 1',
					color: 'rgba(255, 255, 255, 0.84)',
					textShadow: isIos ? '0 2px 18px rgba(0, 0, 0, 0.14)' : '0 2px 20px rgba(0, 0, 0, 0.14)',
					transform: 'scale(0.92, 1.04)',
				}}
				className={
					isIos
						? 'mt-1 flex items-center justify-center text-[92px] font-bold leading-none tracking-[-0.04em] tabular-nums'
						: 'mt-1.5 flex items-center justify-center text-[clamp(4.75rem,11vw,7.75rem)] font-bold leading-none tracking-[-0.04em] tabular-nums'
				}
				aria-live="off"
			>
				<span>{hours}</span>
				<span
					aria-hidden="true"
					style={{ margin: '0 0.07em', gap: '0.19em' }}
					className="inline-flex flex-col items-center justify-center"
				>
					<span
						style={{ width: '0.115em', height: '0.115em' }}
						className="block rounded-full bg-current"
					/>
					<span
						style={{ width: '0.115em', height: '0.115em' }}
						className="block rounded-full bg-current"
					/>
				</span>
				<span>{minutes}</span>
			</div>
		</div>
	);
}

export default memo(LockScreenClock);
