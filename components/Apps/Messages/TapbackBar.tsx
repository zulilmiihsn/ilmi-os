'use client';

import { Heart, Laugh, ThumbsDown, ThumbsUp } from 'lucide-react';
import { TAPBACK_KINDS, type MessageReaction, type TapbackKind } from '@/utils/ilmiCloud/protocol';

const TAPBACK_LABELS: Record<TapbackKind, string> = {
	heart: 'Love',
	thumbs_up: 'Like',
	thumbs_down: 'Dislike',
	haha: 'Laugh',
	exclaim: 'Emphasize',
	question: 'Question',
};

export function TapbackGlyph({ kind, size = 12 }: { kind: TapbackKind; size?: number }) {
	switch (kind) {
		case 'heart':
			return <Heart aria-hidden="true" size={size} className="fill-current" />;
		case 'thumbs_up':
			return <ThumbsUp aria-hidden="true" size={size} />;
		case 'thumbs_down':
			return <ThumbsDown aria-hidden="true" size={size} />;
		case 'haha':
			return <Laugh aria-hidden="true" size={size} />;
		case 'exclaim':
			return (
				<span aria-hidden="true" className="font-extrabold leading-none text-[11px] tracking-tight">
					!!
				</span>
			);
		case 'question':
			return (
				<span aria-hidden="true" className="font-extrabold leading-none text-[11px]">
					?
				</span>
			);
	}
}

export function TapbackPicker({
	myReaction,
	onSelect,
	align = 'left',
}: {
	myReaction: TapbackKind | null;
	onSelect: (kind: TapbackKind) => void;
	align?: 'left' | 'right';
}) {
	return (
		<div
			role="toolbar"
			aria-label="Message reactions"
			className={`ios-glass-pill inline-flex items-center gap-1 @xl:gap-0.5 px-2 py-1.5 @xl:px-1.5 @xl:py-1 rounded-full ${
				align === 'right' ? 'self-end' : 'self-start'
			}`}
		>
			{TAPBACK_KINDS.map(kind => {
				const active = myReaction === kind;
				return (
					<button
						key={kind}
						type="button"
						onClick={() => onSelect(kind)}
						aria-label={TAPBACK_LABELS[kind]}
						aria-pressed={active}
						title={TAPBACK_LABELS[kind]}
						className={`w-9 h-9 @xl:w-6 @xl:h-6 rounded-full flex items-center justify-center transition-all active:scale-90 ${
							active
								? 'bg-ios-blue text-white'
								: 'text-gray-700 dark:text-gray-200 @xl:text-gray-600 dark:@xl:text-gray-300 hover:bg-black/8 dark:hover:bg-white/12'
						}`}
					>
						<TapbackGlyph kind={kind} size={14} />
					</button>
				);
			})}
		</div>
	);
}

export function TapbackBadges({
	reactions,
	myHandle,
	onToggle,
	align = 'left',
}: {
	reactions: readonly MessageReaction[];
	myHandle: string;
	onToggle: (kind: TapbackKind) => void;
	align?: 'left' | 'right';
}) {
	if (reactions.length === 0) return null;
	const me = myHandle.trim().toLowerCase();
	const counts = new Map<TapbackKind, { count: number; mine: boolean }>();
	for (const r of reactions) {
		const prev = counts.get(r.reaction);
		const isMine = r.fromHandle.toLowerCase() === me;
		if (prev) {
			prev.count += 1;
			if (isMine) prev.mine = true;
		} else {
			counts.set(r.reaction, { count: 1, mine: isMine });
		}
	}

	return (
		<div
			className={`flex flex-wrap items-center gap-1 mt-1 ${
				align === 'right' ? 'justify-end' : 'justify-start'
			}`}
		>
			{Array.from(counts.entries()).map(([kind, info]) => (
				<button
					key={kind}
					type="button"
					onClick={() => onToggle(kind)}
					aria-label={`${TAPBACK_LABELS[kind]} (${info.count})`}
					className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border transition-transform active:scale-95 ${
						info.mine
							? 'bg-ios-blue text-white border-ios-blue'
							: 'bg-white dark:bg-[#2c2c2e] text-gray-700 dark:text-gray-200 border-black/10 dark:border-white/15'
					}`}
				>
					<TapbackGlyph kind={kind} size={10} />
					{info.count > 1 && <span>{info.count}</span>}
				</button>
			))}
		</div>
	);
}

export function TypingBubble({ handles }: { handles: readonly string[] }) {
	if (handles.length === 0) return null;
	const label =
		handles.length === 1
			? `@${handles[0]} is typing`
			: `${handles
					.slice(0, 2)
					.map(h => `@${h}`)
					.join(', ')} typing`;
	return (
		<div className="flex items-center gap-2 mt-2.5" aria-live="polite">
			<div className="inline-flex items-center gap-1 px-3 py-2 rounded-[18px] rounded-bl-md bg-[#e9e9eb] dark:bg-[#2c2c2e]">
				<span className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-gray-400 animate-bounce [animation-delay:-0.24s]" />
				<span className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-gray-400 animate-bounce [animation-delay:-0.12s]" />
				<span className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-gray-400 animate-bounce" />
			</div>
			<span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{label}</span>
		</div>
	);
}
