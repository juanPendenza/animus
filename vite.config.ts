import { defineConfig, type Plugin } from 'vite';

/** Mete el CSS (unos 5 KB) dentro del HTML: la página se dibuja sin esperar otro archivo. */
const inlineCss = (): Plugin => ({
  name: 'inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (html?.type !== 'asset') return;
    html.source = String(html.source).replace(/\s*<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (tag, file) => {
      const css = bundle[file];
      if (css?.type !== 'asset') return tag;
      delete bundle[file];
      // las rutas eran relativas a assets/ y ahora lo son al HTML
      return `\n    <style>${String(css.source).trim().replaceAll('url(../', 'url(./')}</style>`;
    });
  },
});

// rutas relativas: el sitio funciona igual en /animus/ (GitHub Pages) que en la raíz de un dominio
export default defineConfig({ base: './', plugins: [inlineCss()], worker: { format: 'es' } });
