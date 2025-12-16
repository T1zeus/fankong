import request from './api'

// 获取文件夹列表
export const getFolders = (params) => {
  return request({
    url: '/folders/',
    method: 'GET',
    params
  })
}

// 删除文件夹
export const deleteFolder = (folder) => {
  return request({
    url: '/folders/',
    method: 'DELETE',
    data: { folder }
  })
}

// 获取文件夹下的图片
export const getFolderPhotos = (params) => {
  return request({
    url: '/folder-photos/',
    method: 'GET',
    params
  })
}

