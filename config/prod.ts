export default {
  defineConstants: {
    'process.env.TARO_APP_API_MODE': JSON.stringify(process.env.TARO_APP_API_MODE || 'cloudcontainer'),
    'process.env.TARO_APP_API_BASE_URL': JSON.stringify(process.env.TARO_APP_API_BASE_URL || ''),
    'process.env.TARO_APP_CLOUDBASE_ENV': JSON.stringify(process.env.TARO_APP_CLOUDBASE_ENV || 'test-d4gbdnhvpbd7e531c'),
    'process.env.TARO_APP_CLOUDBASE_SERVICE': JSON.stringify(process.env.TARO_APP_CLOUDBASE_SERVICE || 'shike-backend')
  },
  mini: {},
  h5: {}
}
