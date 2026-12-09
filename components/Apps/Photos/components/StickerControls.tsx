'use client';

import type { StickerEffect, StickerShape } from '../socialStudioUtils';

const STICKER_SHAPES: { id: StickerShape; label: string }[] = [
	{ id: 'rounded', label: 'Squircle' },
	{ id: 'circle', label: 'Circle' },
	{ id: 'heart', label: 'Heart' },
	{ id: 'star', label: 'Star' },
	{ id: 'stamp', label: 'Stamp' },
];

const STICKER_EFFECTS: { id: StickerEffect; label: string }[] = [
	{ id: 'classic', label: 'Original' },
	{ id: 'puffy', label: 'Puffy' },
	{ id: 'foil', label: 'Shiny' },
	{ id: 'outline', label: 'Outline' },
];

interface StickerControlsProps {
	stickerShape: StickerShape;
	setStickerShape: (shape: StickerShape) => void;
	stickerEffect: StickerEffect;
	setStickerEffect: (effect: StickerEffect) => void;
	stickerLabel: string;
	setStickerLabel: (value: string) => void;
}

export function StickerControls({
	stickerShape,
	setStickerShape,
	stickerEffect,
	setStickerEffect,
	stickerLabel,
	setStickerLabel,
}: StickerControlsProps) {
	return (
		<>
			<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
				<div className="p-3 space-y-2">
					<p className="text-[11px] font-medium text-white/55">Cutout Shape</p>
					<div className="flex flex-wrap gap-1.5">
						{STICKER_SHAPES.map(sh => (
							<button
								key={sh.id}
								type="button"
								aria-pressed={stickerShape === sh.id}
								onClick={() => setStickerShape(sh.id)}
								className={`px-2.5 py-1.5 rounded-[9px] text-[11px] font-medium transition-all ${
									stickerShape === sh.id
										? 'bg-[#3a3a3c] text-white ring-1 ring-white/25'
										: 'bg-white/[0.04] text-white/75 hover:bg-white/[0.09]'
								}`}
							>
								{sh.label}
							</button>
						))}
					</div>
				</div>

				<div className="p-3 space-y-2">
					<p className="text-[11px] font-medium text-white/55">Effect</p>
					<div className="grid grid-cols-4 gap-1 p-[3px] rounded-[10px] bg-black/35">
						{STICKER_EFFECTS.map(ef => (
							<button
								key={ef.id}
								type="button"
								aria-pressed={stickerEffect === ef.id}
								onClick={() => setStickerEffect(ef.id)}
								className={`h-[26px] flex items-center justify-center rounded-[7px] text-[11px] leading-none font-medium transition-all ${
									stickerEffect === ef.id
										? 'bg-[#3a3a3c] text-white shadow-xs'
										: 'text-white/65 hover:text-white'
								}`}
							>
								{ef.label}
							</button>
						))}
					</div>
				</div>

				<label className="px-3 py-2.5 block space-y-1">
					<span className="text-[11px] font-medium text-white/55">Label (Optional)</span>
					<input
						type="text"
						maxLength={20}
						value={stickerLabel}
						onChange={e => setStickerLabel(e.target.value)}
						placeholder="e.g. POV, iLmi OS"
						className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white placeholder:text-white/35 outline-none"
					/>
				</label>
			</div>

			<p className="px-1 text-[11px] text-white/45 leading-relaxed">
				Transparent PNG with die-cut white border, ready for WhatsApp & IG Story stickers.
			</p>
		</>
	);
}
