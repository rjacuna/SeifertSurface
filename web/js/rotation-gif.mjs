import { GIFEncoder, applyPalette, quantize } from './vendor/gifenc.mjs';

export function encodeRotation(canvas, renderFrame, { frames = 40, duration = 4000 } = {}) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const encoder = GIFEncoder();
  let poster, palette;
  for (let frame = 0; frame < frames; frame++) {
    renderFrame(2 * Math.PI * frame / frames);
    const pixels = context.getImageData(0, 0, width, height).data;
    // Use a fixed representative for each GIF encoder RGB565 bin. Otherwise
    // the first pixel encountered in a bin can change its color as the image turns.
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = (pixels[i] & 248) | (pixels[i] >> 5);
      pixels[i + 1] = (pixels[i + 1] & 252) | (pixels[i + 1] >> 6);
      pixels[i + 2] = (pixels[i + 2] & 248) | (pixels[i + 2] >> 5);
    }
    if (frame === 0) {
      poster = canvas.toDataURL('image/webp', 0.88);
      palette = quantize(pixels, 127);
      if (!palette.some(color => color.every(channel => channel === 255))) palette.push([255, 255, 255]);
    }
    encoder.writeFrame(applyPalette(pixels, palette), width, height, {
      palette: frame === 0 ? palette : undefined, delay: duration / frames, repeat: 0,
    });
  }
  encoder.finish();
  return { gif: new Blob([encoder.bytesView()], { type: 'image/gif' }), poster };
}
