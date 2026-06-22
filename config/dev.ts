export default {
  defineConstants: {
    'process.env.TARO_APP_API_MODE': JSON.stringify(process.env.TARO_APP_API_MODE || 'http'),
    'process.env.TARO_APP_API_BASE_URL': JSON.stringify(
      process.env.TARO_APP_API_BASE_URL || 'https://shike-backend-269793-9-1252534988.sh.run.tcloudbase.com'
    ),
    'process.env.TARO_APP_CLOUDBASE_ENV': JSON.stringify(process.env.TARO_APP_CLOUDBASE_ENV || 'test-d4gbdnhvpbd7e531c'),
    'process.env.TARO_APP_CLOUDBASE_SERVICE': JSON.stringify(process.env.TARO_APP_CLOUDBASE_SERVICE || 'shike-backend')
  },
  logger: {
    quiet: false,
    stats: true
  },
  mini: {},
  h5: {}
}
