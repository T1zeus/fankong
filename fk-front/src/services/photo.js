import request from './api'

// 上传图片
export const uploadPhoto = (formData) => {
  return request({
    url: '/photo-upload/',
    method: 'POST',
    data: formData,
    // 不要手动设置 Content-Type，让浏览器自动设置（包含 boundary）
    // 手动设置会阻止浏览器添加 boundary，导致 multer 无法解析文件
  })
}

// 获取图片列表
export const getPhotos = (params) => {
  return request({
    url: '/photos/',
    method: 'GET',
    params
  })
}

// 删除图片
export const deletePhoto = (id) => {
  return request({
    url: '/photos/',
    method: 'DELETE',
    data: { id }
  })
}

// 获取图片详情
export const getPhotoDetail = (id) => {
  return request({
    url: '/photo-detail/',
    method: 'POST',
    data: { id }
  })
}

// 获取统计数据
export const getPhotoStats = (folder = null) => {
  return request({
    url: '/photo-upload/stats/',
    method: 'GET',
    params: folder ? { folder } : {}
  })
}

// 获取近一周统计数据
export const getWeeklyStats = () => {
  return request({
    url: '/photo-upload/weekly-stats/',
    method: 'GET'
  })
}

// 更新图片信息
export const updatePhoto = (id, data) => {
  return request({
    url: '/photos/',
    method: 'PUT',
    data: { id, ...data }
  })
}

