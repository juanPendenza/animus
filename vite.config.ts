import { defineConfig } from 'vite';

// rutas relativas: el sitio funciona igual en /animus/ (GitHub Pages) que en la raíz de un dominio
export default defineConfig({ base: './' });
