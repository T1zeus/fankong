import axios from 'axios'
import { API_BASE_URL } from '@/config/constants'

// 创建 axios 实例
const request = axios.create({
  baseURL: API_BASE_URL,
  // 移除默认的 Content-Type，让每个请求根据需要设置
})

// 请求拦截器：处理 FormData
request.interceptors.request.use(
  (config) => {
    // 如果是 FormData，删除 Content-Type，让浏览器自动设置（包含 boundary）
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type']
    } else {
      // 非 FormData 请求，设置 JSON Content-Type
      config.headers['Content-Type'] = 'application/json'
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器：统一错误处理
request.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response) {
      switch (error.response.status) {
        case 404:
          console.error('请求的资源不存在')
          break
        case 500:
          console.error('服务器错误')
          break
        default:
          console.error('请求失败:', error.message)
      }
    }
    return Promise.reject(error)
  }
)

export default request
