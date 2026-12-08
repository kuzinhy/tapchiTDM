import QRCode from 'qrcode';

export async function renderShareQr(canvas, url) {
  if (!canvas) return;
  await QRCode.toCanvas(canvas, url, {
    width: 210,
    margin: 2,
    color: {
      dark: '#0f2447',
      light: '#ffffff',
    },
  });
}

export function downloadQrCanvas(canvas, pageNum) {
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = `QR-Tap-san-TDM-2026-trang-${pageNum}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
