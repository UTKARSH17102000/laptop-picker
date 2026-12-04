// Copies the single-file build to the repo root as the submission artifact.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'laptop-picker.html');
console.log('Wrote laptop-picker.html');
