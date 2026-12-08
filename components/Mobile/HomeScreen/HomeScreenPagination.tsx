'use client';

import { memo } from 'react';
import { triggerHaptic } from '@/utils/haptic';

interface HomeScreenPaginationProps {
	currentPage: number;
	totalPages?: number;
	visible: boolean;
	onPageChange?: (page: number) => void;
}

function HomeScreenPagination({
	currentPage,
	totalPages = 2,
	visible,
	onPageChange,
}: HomeScreenPaginationProps) {
	if (!visible) return null;

	return (
		<div className="absolute bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+108px)] left-0 right-0 flex justify-center z-20 pointer-events-none">
			<div className="bg-white/22 dark:bg-white/16 backdrop-blur-xl backdrop-saturate-150 border border-white/28 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45),0_2px_10px_rgba(0,0,0,0.14)] pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full">
				{Array.from({ length: totalPages }).map((_, index) => {
					const isCurrent = currentPage === index;
					return (
						<button
							key={index}
							type="button"
							onClick={() => {
								if (!isCurrent) {
									triggerHaptic('light');
									onPageChange?.(index);
								}
							}}
							aria-label={`Page ${index + 1}${isCurrent ? ' (current)' : ''}`}
							aria-current={isCurrent ? 'page' : undefined}
							className={`h-[7px] rounded-full transition-[width,background-color,transform] duration-350 ease-[cubic-bezier(0.34,1.4,0.64,1)] cursor-pointer border-0 p-0 active:scale-90 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
								isCurrent
									? 'w-4 bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]'
									: 'w-[7px] bg-white/45 hover:bg-white/75'
							}`}
						/>
					);
				})}
			</div>
		</div>
	);
}

export default memo(HomeScreenPagination);
