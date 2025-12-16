// 开发环境和生产环境的 API 地址
// 生产环境使用相对路径，通过 Nginx 代理到后端
// 开发环境使用完整 URL 直接访问后端
export const API_BASE_URL = import.meta.env.PROD 
  ? '/api'  // 生产环境：使用相对路径，通过 Nginx 代理
  : (import.meta.env.VITE_API_URL || 'http://localhost:8001/api')  // 开发环境

export const IMAGE_BASE_URL = import.meta.env.PROD
  ? ''  // 生产环境：使用相对路径
  : (import.meta.env.VITE_IMAGE_URL || 'http://localhost:8001')  // 开发环境

// 分页配置
export const PAGE_SIZE = 12

// 图片分类
export const PHOTO_CATEGORIES = {
  TARGET_WITH_HEADSCARF: 'target_with_headscarf',
  WITH_HEADSCARF: 'with_headscarf',
  TARGET: 'target',
  OTHER: 'other'
}

// 分类显示名称
export const CATEGORY_NAMES = {
  target_with_headscarf: '戴头巾的目标人员',
  with_headscarf: '戴头巾',
  target: '目标人员',
  other: '其他'
}

