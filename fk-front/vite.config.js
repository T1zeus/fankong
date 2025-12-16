import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import legacy from '@vitejs/plugin-legacy'
import selectorParser from 'postcss-selector-parser'
import autoprefixer from 'autoprefixer'
import postcssPresetEnv from 'postcss-preset-env'
import path from 'path'

// 移除 :where() 伪类（Chrome 77 不支持）
const removeWherePseudo = () => {
  const processor = selectorParser(selectors => {
    selectors.walkPseudos(pseudo => {
      if (pseudo.value !== ':where') return
      const [firstSelector] = pseudo.nodes || []
      if (!firstSelector) {
        pseudo.remove()
        return
      }
      const clones = firstSelector.clone().nodes
      if (clones && clones.length) {
        pseudo.replaceWith(...clones)
      } else {
        pseudo.replaceWith(firstSelector.clone())
      }
    })
  })

  return {
    postcssPlugin: 'remove-where-pseudo',
    Once(root) {
      root.walkRules(rule => {
        if (!rule.selector || !rule.selector.includes(':where(')) return
        rule.selector = processor.processSync(rule.selector)
      })
    },
  }
}
removeWherePseudo.postcss = true

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: [
        'Chrome >= 77',
        'Firefox >= 54',
        'Safari >= 10.1',
        'Edge >= 15',
      ],
      additionalLegacyPolyfills: [
        'regenerator-runtime/runtime',
      ],
      renderLegacyChunks: true,
      modernPolyfills: true,
      polyfills: [
        'es.symbol',
        'es.array.filter',
        'es.promise',
        'es.promise.finally',
        'es/map',
        'es/set',
        'es.array.for-each',
        'es.object.define-properties',
        'es.object.define-property',
        'es.object.get-own-property-descriptor',
        'es.object.get-own-property-descriptors',
        'es.object.keys',
        'es.object.to-string',
        'web.dom-collections.for-each',
        'esnext.global-this',
        'esnext.string.match-all',
      ],
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@services': path.resolve(__dirname, './src/services'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@styles': path.resolve(__dirname, './src/styles'),
    }
  },
  server: {
    port: 3333,
    proxy: {
      '/api': {
        target: 'http://localhost:8001',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8001',
        changeOrigin: true,
      }
    }
  },
  css: {
    postcss: {
      plugins: [
        postcssPresetEnv({
          browsers: ['Chrome >= 77'],
          features: {
            'custom-properties': false, // Chrome 77 支持 CSS 变量
          },
        }),
        autoprefixer({
          overrideBrowserslist: ['Chrome >= 77'],
        }),
        removeWherePseudo(),
      ],
    },
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
      }
    }
  },
  build: {
    target: 'chrome77',
    cssCodeSplit: true,
    cssMinify: 'esbuild',
  }
})
