import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** The browser may only talk to this site, so a document cannot be sent anywhere else. */
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Copies the OCR engine, its language file and the PDF decoders into the site, so nothing is loaded from elsewhere. */
function ownEngine(): Plugin {
  const modules = join(import.meta.dirname, 'node_modules');
  const target = join(import.meta.dirname, 'public/ocr');
  const files = [
    'tesseract.js/dist/worker.min.js',
    'tesseract.js-core/tesseract-core-lstm.wasm.js',
    'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
    'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
    'tesseract.js-core/LICENSE',
    '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  ];
  return {
    name: 'own-engine',
    buildStart() {
      mkdirSync(target, { recursive: true });
      for (const file of files) cpSync(join(modules, file), join(target, file.split('/').at(-1)!));
      cpSync(join(modules, 'pdfjs-dist/wasm'), join(target, 'pdf'), { recursive: true });
      cpSync(join(modules, 'pdfjs-dist/standard_fonts'), join(target, 'pdf-fonts'), { recursive: true });
    },
    transformIndexHtml: {
      order: 'post',
      handler: (_html, context) =>
        context.server
          ? []
          : [
              {
                tag: 'meta',
                attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
                injectTo: 'head-prepend',
              },
            ],
    },
  };
}

export default defineConfig({ base: './', plugins: [react(), ownEngine()], build: { chunkSizeWarningLimit: 700 } });
