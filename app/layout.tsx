import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import PwaRegistrar from '@/components/PwaRegistrar';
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
	applicationName: 'iLmi OS',
	manifest: '/manifest.webmanifest',
	appleWebApp: {
		capable: true,
		title: 'iLmi',
		statusBarStyle: 'black-translucent',
	},
	formatDetection: {
		telephone: false,
	},
	icons: {
		icon: [
			{ url: '/favicon.svg', type: 'image/svg+xml' },
			{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
			{ url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
		],
		apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
	},
};

export const viewport: Viewport = {
	width: 'device-width',
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
	viewportFit: 'cover',
	themeColor: '#0b0b0d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html
			lang="en"
			className={`${geistSans.variable} ${geistMono.variable}`}
			suppressHydrationWarning
		>
			<body className="font-sans antialiased">
				{children}
				<PwaRegistrar />
			</body>
		</html>
	);
}
