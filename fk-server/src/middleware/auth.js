/**
 * Token 认证中间件
 */

const authService = require('../services/authService')

/**
 * Token 认证中间件
 * 从请求头获取 token 并验证
 */
async function authenticateToken(req, res, next) {
  // 从请求头获取 token
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1] // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ 
      status: false, 
      msg: '未提供认证令牌' 
    })
  }

  try {
    const user = await authService.validateToken(token)
    if (!user) {
      return res.status(403).json({ 
        status: false, 
        msg: '无效的认证令牌' 
      })
    }
    
    // 将用户信息附加到请求对象
    req.user = user
    next()
  } catch (error) {
    console.error('认证失败:', error)
    return res.status(403).json({ 
      status: false, 
      msg: '认证失败' 
    })
  }
}

module.exports = { authenticateToken }

