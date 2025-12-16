import { IMAGE_BASE_URL } from '@/config/constants'

export const resolveImageUrl = (path = '') => {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  if (path.startsWith('/media')) {
    // 后端静态资源（已经是完整路径）
    return path
  }
  if (path.startsWith('/')) {
    // 前端 public 目录资源
    return path
  }
  // 数据库中的路径格式是 photos/filename.jpg，需要转换为 /media/photos/filename.jpg
  if (path.startsWith('photos/')) {
    return `/media/${path}`
  }
  // 其他情况，使用 IMAGE_BASE_URL
  return `${IMAGE_BASE_URL}/${path}`
}

