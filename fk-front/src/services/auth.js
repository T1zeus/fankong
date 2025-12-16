import request from './api'

// 用户登录
export const login = (data) => {
  return request({
    url: '/login',
    method: 'POST',
    data
  })
}

// 用户注册
export const register = (data) => {
  return request({
    url: '/register',
    method: 'POST',
    data
  })
}

// 修改密码
export const changePassword = (data) => {
  return request({
    url: '/change-password',
    method: 'POST',
    data
  })
}

// 获取用户信息
export const getUserInfo = () => {
  return request({
    url: '/user-info',
    method: 'GET'
  })
}

