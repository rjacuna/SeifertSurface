/* global createTachyon */
'use strict';
self.onmessage = async ({data: {scene, width, height}}) => {
  try {
    importScripts('vendor/tachyon.js');
    const tachyon = await createTachyon({
      print: () => {},
      locateFile: filename => new URL('vendor/' + filename, self.location.href).href,
    });
    tachyon.FS.writeFile('scene.dat', scene);
    const rgb = tachyon._malloc(3 * width * height);
    if (!rgb) throw new Error('Tachyon could not allocate the image.');
    try {
      if (tachyon._render_tachyon(width, height, rgb) !== 0) throw new Error('Tachyon could not read the scene.');
      const rgba = new Uint8ClampedArray(4 * width * height);
      for (let y = 0; y < height; y++) {
        // Tachyon stores the bottom row first.
        for (let x = 0, from = rgb + 3*(height-y-1)*width, to = 4*y*width; x < width; x++) {
          rgba[to++] = tachyon.HEAPU8[from++];
          rgba[to++] = tachyon.HEAPU8[from++];
          rgba[to++] = tachyon.HEAPU8[from++];
          rgba[to++] = 255;
        }
      }
      self.postMessage({rgba}, [rgba.buffer]);
    } finally {
      tachyon._free(rgb);
    }
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
