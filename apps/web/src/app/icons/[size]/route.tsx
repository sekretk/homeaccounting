import { ImageResponse } from 'next/og';

// PNG app icons generated at request time (cached by the browser). Public: needed before login.
const SIZES = new Set([180, 192, 512]);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response('Not found', { status: 404 });
  const maskable = new URL(req.url).searchParams.has('maskable');
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#2f6f4f',
        color: '#fff',
        fontSize: size * (maskable ? 0.42 : 0.6),
        fontWeight: 700,
        borderRadius: maskable ? 0 : size * 0.2,
      }}
    >
      ₽
    </div>,
    {
      width: size,
      height: size,
      headers: { 'Cache-Control': 'public, max-age=604800, immutable' },
    },
  );
}
