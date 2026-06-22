import Taro from '@tarojs/taro'

const bomPrefixedCsv = (content: string) => `\uFEFF${content}`

const getUserDataPath = (): string | undefined => {
  const wxEnv = (globalThis as { wx?: { env?: { USER_DATA_PATH?: string } } }).wx?.env
  return wxEnv?.USER_DATA_PATH
}

export const exportCsvFile = async (filename: string, content: string): Promise<void> => {
  const csv = bomPrefixedCsv(content)

  if (Taro.getEnv() !== Taro.ENV_TYPE.WEAPP) {
    await Taro.setClipboardData({ data: csv })
    await Taro.showModal({
      title: '导出已复制',
      content: '当前不是微信小程序环境，CSV 内容已经复制到剪贴板。',
      showCancel: false
    })
    return
  }

  const fsManager = (Taro as typeof Taro & {
    getFileSystemManager?: () => {
      writeFile: (options: {
        filePath: string
        data: string
        encoding: 'utf8'
        success?: () => void
        fail?: (error: { errMsg?: string }) => void
      }) => void
    }
  }).getFileSystemManager?.()

  const userDataPath = getUserDataPath()

  if (!fsManager || !userDataPath) {
    await Taro.setClipboardData({ data: csv })
    throw new Error('当前环境不支持直接写入文件，已自动复制 CSV 内容')
  }

  const filePath = `${userDataPath}/${filename}`

  await new Promise<void>((resolve, reject) => {
    fsManager.writeFile({
      filePath,
      data: csv,
      encoding: 'utf8',
      success: () => resolve(),
      fail: (error) => reject(new Error(error.errMsg || '文件写入失败'))
    })
  })

  await Taro.openDocument({
    filePath,
    showMenu: true
  })
}
