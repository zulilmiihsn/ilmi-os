import { describe, expect, it, vi } from 'vitest';
import { searchItunesCatalog } from './itunesSearch';

const SAMPLE_PAYLOAD = {
	results: [
		{
			trackId: 101,
			trackName: 'Hello',
			artistName: 'Adele',
			collectionName: '25',
			trackTimeMillis: 295000,
			previewUrl: 'https://audio-ssl.itunes.apple.com/preview-101.m4a',
			artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg',
		},
	],
};

describe('searchItunesCatalog', () => {
	it('returns parsed tracks directly when fetch succeeds', async () => {
		const fetchImpl = vi.fn<typeof fetch>(
			async () => new Response(JSON.stringify(SAMPLE_PAYLOAD), { status: 200 })
		);
		const jsonpImpl = vi.fn(async () => SAMPLE_PAYLOAD);

		const res = await searchItunesCatalog('Adele', undefined, { fetchImpl, jsonpImpl });
		expect(res.status).toBe('ok');
		if (res.status === 'ok') {
			expect(res.tracks).toHaveLength(1);
			expect(res.tracks[0]?.title).toBe('Hello');
		}
		expect(jsonpImpl).not.toHaveBeenCalled();
	});

	it('falls back to JSONP when fetch throws a CORS/network error', async () => {
		const fetchImpl = vi.fn<typeof fetch>(async () => {
			throw new TypeError('Failed to fetch');
		});
		const jsonpImpl = vi.fn(async () => SAMPLE_PAYLOAD);

		const res = await searchItunesCatalog('Adele', undefined, { fetchImpl, jsonpImpl });
		expect(jsonpImpl).toHaveBeenCalledWith('Adele', undefined);
		expect(res.status).toBe('ok');
		if (res.status === 'ok') {
			expect(res.tracks[0]?.artist).toBe('Adele');
		}
	});

	it('returns rate_limited without falling back on HTTP 429', async () => {
		const fetchImpl = vi.fn<typeof fetch>(async () => new Response('', { status: 429 }));
		const jsonpImpl = vi.fn(async () => SAMPLE_PAYLOAD);

		const res = await searchItunesCatalog('Adele', undefined, { fetchImpl, jsonpImpl });
		expect(res).toEqual({ status: 'rate_limited' });
		expect(jsonpImpl).not.toHaveBeenCalled();
	});

	it('returns aborted immediately when signal aborts', async () => {
		const controller = new AbortController();
		controller.abort();
		const fetchImpl = vi.fn<typeof fetch>(async () => {
			throw new DOMException('Aborted', 'AbortError');
		});
		const jsonpImpl = vi.fn(async () => SAMPLE_PAYLOAD);

		const res = await searchItunesCatalog('Adele', controller.signal, { fetchImpl, jsonpImpl });
		expect(res).toEqual({ status: 'aborted' });
		expect(jsonpImpl).not.toHaveBeenCalled();
	});
});
