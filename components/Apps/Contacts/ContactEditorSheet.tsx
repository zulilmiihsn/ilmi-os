'use client';

import {
	useEffect,
	useState,
	type Dispatch,
	type FormEvent,
	type RefObject,
	type SetStateAction,
} from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import {
	AVATAR_PALETTES,
	DEFAULT_AVATAR_COLOR,
	getInitials,
	parseAvatarGradient,
	type Contact,
} from './contactsStorage';

export interface ContactFormState {
	firstName: string;
	lastName: string;
	company: string;
	role: string;
	phone: string;
	email: string;
	website: string;
	github: string;
	location: string;
	notes: string;
	avatarColor: string;
}

export function emptyFormState(): ContactFormState {
	return {
		firstName: '',
		lastName: '',
		company: '',
		role: '',
		phone: '',
		email: '',
		website: '',
		github: '',
		location: '',
		notes: '',
		avatarColor: DEFAULT_AVATAR_COLOR,
	};
}

export function formStateFromContact(contact: Contact): ContactFormState {
	return {
		firstName: contact.firstName,
		lastName: contact.lastName,
		company: contact.company,
		role: contact.role,
		phone: contact.phone,
		email: contact.email,
		website: contact.website,
		github: contact.github ?? '',
		location: contact.location,
		notes: contact.notes,
		avatarColor: contact.avatarColor,
	};
}

export interface ContactEditorSheetProps {
	isOpen?: boolean;
	isEditing: boolean;
	darkMode: boolean;
	dividerColor: string;
	dialogRef: RefObject<HTMLDivElement>;
	firstNameInputRef: RefObject<HTMLInputElement>;
	form: ContactFormState;
	setForm: Dispatch<SetStateAction<ContactFormState>>;
	errorMessage: string | null;
	onClose: () => void;
	onSubmit: (event: FormEvent) => void;
}

export function ContactEditorSheet({
	isOpen = true,
	isEditing,
	darkMode,
	dividerColor,
	dialogRef,
	firstNameInputRef,
	form,
	setForm,
	errorMessage,
	onClose,
	onSubmit,
}: ContactEditorSheetProps) {
	const { mounted, exiting } = useAnimatedPresence(isOpen, 190);
	const [lastIsEditing, setLastIsEditing] = useState(isEditing);

	useEffect(() => {
		if (isOpen) {
			setLastIsEditing(isEditing);
		}
	}, [isOpen, isEditing]);

	if (!mounted) return null;

	const titleIsEditing = isOpen ? isEditing : lastIsEditing;

	const inputClass = `w-full px-3.5 py-2.5 text-[17px] @xl:text-[15px] bg-transparent outline-none ${
		darkMode ? 'text-white placeholder-[#636366]' : 'text-[#1c1c1e] placeholder-[#8e8e93]'
	}`;

	return (
		<div
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/50 backdrop-blur-xs p-0 @xl:p-4`}
			onMouseDown={e => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				ref={dialogRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby="contact-dialog-title"
				className={`${exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full @xl:max-w-lg max-h-[90%] flex flex-col rounded-t-[26px] @xl:rounded-[16px] shadow-2xl overflow-hidden ${
					darkMode ? 'bg-[#1c1c1e] text-white' : 'bg-[#f2f2f7] text-[#1c1c1e]'
				}`}
			>
				{/* Drag grabber (mobile) */}
				<div className="pt-2 pb-0.5 flex justify-center @xl:hidden shrink-0">
					<span className="w-9 h-1 rounded-full bg-gray-400/50 block" />
				</div>
				{/* Modal Header */}
				<div
					className={`flex items-center justify-between px-4 py-2.5 border-b shrink-0 ${dividerColor} ${
						darkMode ? 'bg-[#1c1c1e]' : 'bg-[#f2f2f7]'
					}`}
				>
					<button
						type="button"
						onClick={onClose}
						className="text-[17px] @xl:text-[15px] text-ios-blue hover:opacity-80 active:scale-[0.98] transition"
					>
						Cancel
					</button>
					<h3
						id="contact-dialog-title"
						className="text-[17px] @xl:text-[15px] font-semibold tracking-tight"
					>
						{titleIsEditing ? 'Edit Contact' : 'New Contact'}
					</h3>
					<button
						type="submit"
						form="contact-editor-form"
						className="text-[17px] @xl:text-[15px] font-semibold text-ios-blue hover:opacity-80 active:scale-[0.98] transition"
					>
						Done
					</button>
				</div>

				{/* Modal Form Body */}
				<form
					id="contact-editor-form"
					onSubmit={onSubmit}
					className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
				>
					{errorMessage && (
						<div
							role="alert"
							className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[13px] ${
								darkMode
									? 'bg-[#ff453a]/15 text-[#ff6961] border border-[#ff453a]/30'
									: 'bg-[#ff3b30]/10 text-[#c92a22] border border-[#ff3b30]/25'
							}`}
						>
							<AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
							<span>{errorMessage}</span>
						</div>
					)}

					{/* Live Avatar Preview & Poster Palette Picker */}
					<div className="flex flex-col items-center gap-3">
						<div
							aria-hidden="true"
							className="w-16 h-16 rounded-full flex items-center justify-center text-[24px] font-semibold text-white shadow-md"
							style={{
								backgroundImage: `linear-gradient(145deg, ${parseAvatarGradient(form.avatarColor)[0]}, ${parseAvatarGradient(form.avatarColor)[1]})`,
							}}
						>
							{getInitials({
								id: 'preview',
								firstName: form.firstName,
								lastName: form.lastName,
								company: form.company,
								role: form.role,
								phone: form.phone,
								email: form.email,
								website: form.website,
								github: form.github,
								location: form.location,
								notes: form.notes,
								avatarColor: form.avatarColor,
							})}
						</div>
						<div
							role="radiogroup"
							aria-label="Poster color"
							className="flex items-center gap-2 flex-wrap justify-center"
						>
							{AVATAR_PALETTES.map(palette => {
								const selected = form.avatarColor === palette.value;
								return (
									<button
										key={palette.id}
										type="button"
										role="radio"
										aria-checked={selected}
										aria-label={palette.label}
										onClick={() =>
											setForm(prev => ({
												...prev,
												avatarColor: palette.value,
											}))
										}
										className={`w-7 h-7 rounded-full transition active:scale-[0.95] flex items-center justify-center ${
											selected
												? 'ring-2 ring-ios-blue ring-offset-2 ring-offset-transparent'
												: 'opacity-85 hover:opacity-100'
										}`}
										style={{
											backgroundImage: `linear-gradient(145deg, ${palette.from}, ${palette.to})`,
										}}
									>
										{selected && <Check aria-hidden="true" className="w-3.5 h-3.5 text-white" />}
									</button>
								);
							})}
						</div>
					</div>

					{/* Identity Group */}
					<div
						className={`rounded-[12px] overflow-hidden divide-y ${
							darkMode ? 'bg-[#2c2c2e] divide-[#38383a]' : 'bg-[#ffffff] divide-[#c6c6c8]/60'
						}`}
					>
						<input
							ref={firstNameInputRef}
							type="text"
							value={form.firstName}
							onChange={e => setForm(prev => ({ ...prev, firstName: e.target.value }))}
							placeholder="First name"
							aria-label="First name"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.lastName}
							onChange={e => setForm(prev => ({ ...prev, lastName: e.target.value }))}
							placeholder="Last name"
							aria-label="Last name"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.company}
							onChange={e => setForm(prev => ({ ...prev, company: e.target.value }))}
							placeholder="Company"
							aria-label="Company"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.role}
							onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}
							placeholder="Role / Title"
							aria-label="Role"
							className={inputClass}
						/>
					</div>

					{/* Contact Channels Group */}
					<div
						className={`rounded-[12px] overflow-hidden divide-y ${
							darkMode ? 'bg-[#2c2c2e] divide-[#38383a]' : 'bg-[#ffffff] divide-[#c6c6c8]/60'
						}`}
					>
						<input
							type="tel"
							value={form.phone}
							onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
							placeholder="Phone"
							aria-label="Phone"
							className={inputClass}
						/>
						<input
							type="email"
							value={form.email}
							onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
							placeholder="Email"
							aria-label="Email"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.website}
							onChange={e => setForm(prev => ({ ...prev, website: e.target.value }))}
							placeholder="Website"
							aria-label="Website"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.github}
							onChange={e => setForm(prev => ({ ...prev, github: e.target.value }))}
							placeholder="GitHub"
							aria-label="GitHub"
							className={inputClass}
						/>
						<input
							type="text"
							value={form.location}
							onChange={e => setForm(prev => ({ ...prev, location: e.target.value }))}
							placeholder="Location"
							aria-label="Location"
							className={inputClass}
						/>
					</div>

					{/* Notes Group */}
					<div
						className={`rounded-[12px] overflow-hidden ${
							darkMode ? 'bg-[#2c2c2e]' : 'bg-[#ffffff]'
						}`}
					>
						<textarea
							rows={3}
							value={form.notes}
							onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
							placeholder="Notes"
							aria-label="Notes"
							className={`${inputClass} resize-none`}
						/>
					</div>
				</form>
			</div>
		</div>
	);
}
