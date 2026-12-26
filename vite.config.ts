import { defineConfig } from 'vite'
import { cpSync, copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig({
  base: './', // Conserva rutas relativas al publicar bajo /bruno-provips/.
  // La distribución de Phaser 3 sin Matter cubre todo lo usado por esta escena.
  resolve: { alias: { phaser: 'phaser/dist/phaser-arcade-physics.min.js' } },
  build: {
    copyPublicDir: false,
    rollupOptions: {
      output: {
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
  plugins: [{
    name: 'release-assets',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) return
      for (const folder of ['art', 'assets', 'ui', 'walls'])
        cpSync(resolve('public', folder), resolve(dir, folder), { recursive: true })
      const licenses = resolve(dir, 'licenses')
      mkdirSync(licenses, { recursive: true })
      copyFileSync('node_modules/phaser/LICENSE.md', resolve(licenses, 'phaser.txt'))
      copyFileSync('node_modules/three/LICENSE', resolve(licenses, 'three.txt'))
      copyFileSync('node_modules/@fontsource/jersey-10/LICENSE', resolve(licenses, 'jersey-10.txt'))
    },
  }],
})
