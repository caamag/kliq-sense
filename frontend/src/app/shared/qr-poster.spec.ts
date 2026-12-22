import { POSTER_H, POSTER_W, PosterData, buildPoster, drawPoster, kliqLogoSvg, loadImage, wrapLines } from './qr-poster';

/** Contexto 2D falso: registra as chamadas; measureText mede 10px por caractere. */
function fakeCtx() {
  const calls: { name: string; args: unknown[] }[] = [];
  const gradient = { addColorStop: vi.fn() };
  const target: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 10 }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  };
  const ctx = new Proxy(target, {
    get(obj, key: string) {
      if (key in obj) return obj[key];
      return (...args: unknown[]) => calls.push({ name: key, args });
    },
    set(obj, key: string, value) {
      obj[key] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

/** Image falsa: "carrega" tudo, menos endereços com "quebrada" (erro) ou "lenta" (nunca responde). */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  crossOrigin = '';
  width = 100;
  height = 50;
  set src(v: string) {
    if (v.includes('lenta')) return;
    setTimeout(() => (v.includes('quebrada') ? this.onerror?.() : this.onload?.()));
  }
}

const data = (over: Partial<PosterData> = {}): PosterData => ({
  qr: 'data:image/png;base64,qr',
  title: 'Sua opinião importa',
  subtitle: 'Conte como foi sua experiência. Leva menos de 1 minuto.',
  scan: 'Aponte a câmera do celular',
  surveyTitle: 'Atendimento na loja',
  poweredBy: 'Pesquisa feita com',
  company: { name: 'Café Aurora', description: 'Cafeteria artesanal', logoUrl: null },
  ...over,
});

describe('qr-poster', () => {
  beforeEach(() => vi.stubGlobal('Image', FakeImage));
  afterEach(() => vi.unstubAllGlobals());

  it('wraps text and cuts the last line with an ellipsis', () => {
    const { ctx } = fakeCtx();
    expect(wrapLines(ctx, 'um dois tres', 1000, 2)).toEqual(['um dois tres']);
    expect(wrapLines(ctx, 'um dois tres quatro', 80, 2)).toEqual(['um dois', 'tres…']);
    expect(wrapLines(ctx, 'palavragigante', 50, 1)).toEqual(['palavragigante']);
    expect(wrapLines(ctx, '   ', 50, 2)).toEqual([]);
  });

  it('loads images, returning null on error or timeout', async () => {
    expect(await loadImage('ok.png', true)).toBeInstanceOf(FakeImage);
    expect(await loadImage('quebrada.png')).toBeNull();
    expect(await loadImage('lenta.png', false, 5)).toBeNull();
  });

  it('builds the kliq sense logo as SVG', () => {
    const svg = kliqLogoSvg();
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('sense');
  });

  it('draws the poster with and without images', () => {
    const img = new FakeImage() as unknown as HTMLImageElement;
    const full = fakeCtx();
    drawPoster(full.ctx, data(), { qr: img, logo: img, kliq: img });
    const texts = full.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
    expect(texts).toEqual(expect.arrayContaining(['Café Aurora', 'Cafeteria artesanal', 'Pesquisa feita com']));
    expect(full.calls.filter((c) => c.name === 'drawImage').length).toBe(3);

    const bare = fakeCtx();
    drawPoster(bare.ctx, data({ company: { name: 'aurora' } }), { qr: null, logo: null, kliq: null });
    const bareTexts = bare.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
    expect(bareTexts).toContain('A'); // inicial no lugar da logo
    expect(bare.calls.some((c) => c.name === 'drawImage')).toBe(false);
  });

  it('builds a PNG and retries without the logo when the canvas is tainted', async () => {
    const { ctx, calls } = fakeCtx();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const toUrl = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockImplementationOnce(() => {
        throw new Error('tainted');
      })
      .mockReturnValue('data:image/png;base64,ok');
    const out = await buildPoster(data({ company: { name: 'Café', logoUrl: 'https://exemplo.com/logo.png' } }));
    expect(out).toBe('data:image/png;base64,ok');
    expect(toUrl).toHaveBeenCalledTimes(2);
    expect(calls.filter((c) => c.name === 'fillRect' && c.args[2] === POSTER_W && c.args[3] === POSTER_H).length).toBeGreaterThanOrEqual(2);
  });

  it('fails when there is no 2D canvas', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await expect(buildPoster(data())).rejects.toThrow('canvas');
  });
});
