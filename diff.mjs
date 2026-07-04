import fs from 'fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const img1 = PNG.sync.read(fs.readFileSync('figma-reference.png'));
const img2 = PNG.sync.read(fs.readFileSync('app-actual.png'));

const { width, height } = img1;
const diff = new PNG({ width, height });

const numDiffPixels = pixelmatch(
  img1.data, img2.data, diff.data,
  width, height,
  { threshold: 0.1 }
);

fs.writeFileSync('diff.png', PNG.sync.write(diff));

const totalPixels = width * height;
const matchPercent = (((totalPixels - numDiffPixels) / totalPixels) * 100).toFixed(2);

console.log(`Different pixels: ${numDiffPixels}`);
console.log(`Match: ${matchPercent}%`);
console.log('Diff image saved as diff.png');