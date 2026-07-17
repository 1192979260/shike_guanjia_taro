import { defineConfig, type UserConfigExport } from '@tarojs/cli'

export default defineConfig<'webpack5'>(async (merge) => {
  const baseConfig: UserConfigExport<'webpack5'> = {
    projectName: 'shike-guanjia-taro',
    date: '2026-06-16',
    designWidth: 375,
    deviceRatio: {
      375: 2,
      640: 2.34 / 2,
      750: 1,
      828: 1.81 / 2
    },
    sourceRoot: 'src',
    outputRoot: 'dist',
    plugins: [
      '@tarojs/plugin-framework-react',
      '@tarojs/plugin-platform-weapp',
      '@tarojs/plugin-platform-h5'
    ],
    defineConstants: {
      'process.env.TARO_APP_LESSON_REMINDER_TEMPLATE_ID': JSON.stringify(process.env.TARO_APP_LESSON_REMINDER_TEMPLATE_ID || 'pluT-ikzv-p5mBwXhcWIApzQqe4eyYQVyKlhha0h1b4')
    },
    framework: 'react',
    compiler: {
      type: 'webpack5',
      prebundle: {
        enable: false
      }
    },
    alias: {
      '@': require('path').resolve(__dirname, '..', 'src')
    },
    mini: {
      postcss: {
        pxtransform: {
          enable: true,
          config: {}
        },
        cssModules: {
          enable: false,
          config: {
            namingPattern: 'module',
            generateScopedName: '[name]__[local]___[hash:base64:5]'
          }
        }
      }
    },
    h5: {
      publicPath: '/',
      staticDirectory: 'static',
      postcss: {
        autoprefixer: {
          enable: true,
          config: {}
        }
      }
    }
  }

  if (process.env.NODE_ENV === 'production') {
    return merge({}, baseConfig, require('./prod').default)
  }
  return merge({}, baseConfig, require('./dev').default)
})
