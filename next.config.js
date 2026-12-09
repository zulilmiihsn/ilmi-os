/** @type {import('next').NextConfig} */
const nextConfig = {
	output: 'export',
	images: {
		unoptimized: true,
		localPatterns: [
			{
				pathname: '/media/**',
			},
			{
				pathname: '/**',
				search: '',
			},
		],
	},
	reactStrictMode: true,
	devIndicators: false,
};

module.exports = nextConfig;
