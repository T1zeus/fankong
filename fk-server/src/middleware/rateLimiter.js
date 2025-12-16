/**
 * 速率限制中间件
 */

const rateLimit = require('express-rate-limit')

// 通用速率限制：每分钟 100 次请求
const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 分钟
  max: 100,
  message: {
    status: false,
    msg: '请求过于频繁，请稍后再试'
  },
  standardHeaders: true, // 返回速率限制信息到 `RateLimit-*` 头
  legacyHeaders: false, // 禁用 `X-RateLimit-*` 头
})

// 登录速率限制：每分钟 5 次
const loginLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 分钟
  max: 5,
  message: {
    status: false,
    msg: '登录尝试过于频繁，请稍后再试'
  },
  standardHeaders: true,
  legacyHeaders: false,
})

// 上传速率限制：每分钟 10 次
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 分钟
  max: 10,
  message: {
    status: false,
    msg: '上传过于频繁，请稍后再试'
  },
  standardHeaders: true,
  legacyHeaders: false,
})

module.exports = {
  generalLimiter,
  loginLimiter,
  uploadLimiter
}

