import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
	subsets: ['latin'],
	weight: ['300', '400', '500', '600', '700'],
	variable: '--font-geist-sans',
	display: 'swap',
});

const geistMono = Geist_Mono({
	subsets: ['latin'],
	variable: '--font-geist-mono',
	display: 'swap',
});

export const metadata: Metadata = {
	title: 'iLmi',
	description: 'iLmi - A beautiful macOS and iOS simulator built with Next.js',
	icons: {
		icon: '/favicon.svg',
		apple: '/favicon.svg',
	},
};

export const viewport: Viewport = {
	width: 'device-width',
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
	viewportFit: 'cover',
	themeColor: '#000000',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html
			lang="en"
			className={`${geistSans.variable} ${geistMono.variable}`}
			suppressHydrationWarning
		>
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
