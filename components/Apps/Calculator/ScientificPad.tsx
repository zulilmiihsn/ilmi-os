'use client';

import {
	abs,
	cbrt,
	cos,
	cube,
	exp,
	factorial,
	ln,
	log10,
	reciprocal,
	sin,
	sqrt,
	square,
	tan,
	tenPow,
	twoPow,
	type AngleMode,
	type CalcResult,
} from './calculate';

export interface ScientificPadProps {
	darkMode: boolean;
	mobileScientific: boolean;
	operation: string | null;
	angleMode: AngleMode;
	applyUnaryScientific: (
		compute: (value: number) => CalcResult,
		formatLabel: (operand: string) => string
	) => void;
	inputOperation: (op: string) => void;
	toggleAngleMode: () => void;
	insertConstant: (value: number) => void;
}

export function ScientificPad({
	darkMode,
	mobileScientific,
	operation,
	angleMode,
	applyUnaryScientific,
	inputOperation,
	toggleAngleMode,
	insertConstant,
}: ScientificPadProps) {
	const btnSciBase =
		'h-10 @xl:h-12 @3xl:h-14 rounded-full flex items-center justify-center font-medium text-xs @3xl:text-sm select-none whitespace-nowrap active:scale-[0.96] transition-all duration-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] @xl:shadow-xs';
	const btnSci = darkMode
		? 'bg-[#242426] hover:bg-[#323236] text-white/90 border border-white/[0.08]'
		: 'bg-[#242426] text-white/90 border border-white/[0.08] @xl:bg-[#dcdce2] @xl:hover:bg-[#d0d0d8] @xl:text-black/90 @xl:border-black/5';
	const btnSciActive = darkMode
		? 'bg-white/20 text-white border border-white/35'
		: 'bg-white/20 text-white border border-white/35 @xl:bg-black/15 @xl:text-black @xl:border-black/25';

	return (
		<div
			className={`${
				mobileScientific ? 'grid' : 'hidden'
			} @xl:grid grid-cols-4 gap-1.5 @3xl:gap-2.5`}
			aria-label="Scientific functions"
		>
			{/* Row 1 */}
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(square, x => `(${x})²`)}
				aria-label="Square"
			>
				x²
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(cube, x => `(${x})³`)}
				aria-label="Cube"
			>
				x³
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${operation === '^' ? btnSciActive : btnSci}`}
				onClick={() => inputOperation('^')}
				aria-label="Power"
				aria-pressed={operation === '^'}
			>
				xʸ
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(exp, x => `e^(${x})`)}
				aria-label="e to the power of x"
			>
				eˣ
			</button>

			{/* Row 2 */}
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(reciprocal, x => `1/(${x})`)}
				aria-label="Reciprocal"
			>
				1/x
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(sqrt, x => `√(${x})`)}
				aria-label="Square root"
			>
				√x
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(ln, x => `ln(${x})`)}
				aria-label="Natural logarithm"
			>
				ln
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(log10, x => `log₁₀(${x})`)}
				aria-label="Base-10 logarithm"
			>
				log₁₀
			</button>

			{/* Row 3 */}
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() =>
					applyUnaryScientific(
						v => sin(v, angleMode),
						x => `sin(${x})`
					)
				}
				aria-label="Sine"
			>
				sin
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() =>
					applyUnaryScientific(
						v => cos(v, angleMode),
						x => `cos(${x})`
					)
				}
				aria-label="Cosine"
			>
				cos
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() =>
					applyUnaryScientific(
						v => tan(v, angleMode),
						x => `tan(${x})`
					)
				}
				aria-label="Tangent"
			>
				tan
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(factorial, x => `(${x})!`)}
				aria-label="Factorial"
			>
				x!
			</button>

			{/* Row 4 */}
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(tenPow, x => `10^(${x})`)}
				aria-label="10 to the power of x"
			>
				10ˣ
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(cbrt, x => `∛(${x})`)}
				aria-label="Cube root"
			>
				∛x
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(twoPow, x => `2^(${x})`)}
				aria-label="2 to the power of x"
			>
				2ˣ
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => applyUnaryScientific(abs, x => `|${x}|`)}
				aria-label="Absolute value"
			>
				|x|
			</button>

			{/* Row 5 */}
			<button
				type="button"
				className={`${btnSciBase} ${angleMode === 'rad' ? btnSciActive : btnSci}`}
				onClick={toggleAngleMode}
				aria-label={angleMode === 'deg' ? 'Switch to radians' : 'Switch to degrees'}
				aria-pressed={angleMode === 'rad'}
			>
				{angleMode === 'deg' ? 'Deg' : 'Rad'}
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => insertConstant(Math.PI)}
				aria-label="Pi"
			>
				π
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => insertConstant(Math.E)}
				aria-label="Euler's number"
			>
				e
			</button>
			<button
				type="button"
				className={`${btnSciBase} ${btnSci}`}
				onClick={() => insertConstant(Math.random())}
				aria-label="Random number"
			>
				Rand
			</button>
		</div>
	);
}
