'use client';

import { useState, useEffect, memo } from 'react';

interface DesktopClockProps {
	isOpen?: boolean;
	onClick?: () => void;
}

function DesktopClock({ isOpen = false, onClick }: DesktopClockProps) {
	const [currentTime, setCurrentTime] = useState('');
	const [currentDate, setCurrentDate] = useState('');
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
		const updateClock = () => {
			const now = new Date();
			setCurrentTime(
				now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
			);
			setCurrentDate(
				now
					.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
					.replace(',', '')
			);
		};

		updateClock();
		const interval = setInterval(updateClock, 15_000);

		return () => clearInterval(interval);
	}, []);

	if (!mounted) return null; // Prevent hydration mismatch

	return (
		<button
			type="button"
			onClick={onClick}
			aria-label="Notification Center"
			aria-expanded={isOpen}
			aria-haspopup="dialog"
			className={`h-[22px] px-1.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-black dark:text-white leading-none tabular-nums rounded-[4px] transition-colors cursor-default focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
				isOpen ? 'bg-black/10 dark:bg-white/15' : ''
			}`}
		>
			<span>{currentDate}</span>
			<span>{currentTime}</span>
		</button>
	);
}

export default memo(DesktopClock);
