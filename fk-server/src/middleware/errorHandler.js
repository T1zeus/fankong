/**
 * 统一错误处理中间件
 */

/**
 * 错误处理中间件
 * 必须放在所有路由之后
 */
function errorHandler(err, req, res, next) {
  console.error('Error:', err)

  // 数据库错误
  if (err.code && err.code.startsWith('ER_')) {
    return res.status(500).json({
      status: false,
      msg: '数据库操作失败',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    })
  }

  // 文件系统错误
  if (err.code === 'ENOENT') {
    return res.status(404).json({
      status: false,
      msg: '文件不存在'
    })
  }

  // Multer 文件上传错误
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      status: false,
      msg: '文件大小超出限制'
    })
  }

  // 默认错误
  res.status(err.status || 500).json({
    status: false,
    msg: err.message || '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  })
}

module.exports = { errorHandler }

