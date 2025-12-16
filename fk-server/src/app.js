require('dotenv').config()
const express = require('express')
const cors = require('cors')
const morgan = require('morgan')
const path = require('path')
const { connect, getDb } = require('./utils/db')
const fs = require('fs')
const { spawn } = require('child_process')
const { errorHandler } = require('./middleware/errorHandler')

// ========== 全局错误处理 ==========
process.on('uncaughtException', (error) => {
  console.error('❌ 未捕获的异常:', error)
  // 可以记录到日志文件
  process.exit(1)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ 未处理的 Promise 拒绝:', reason)
  // 可以记录到日志文件
})

const app = express()

// 中间件配置
app.use(cors())                                    // 跨域支持
app.use(express.json({ limit: '100mb' }))          // JSON 解析（100MB 限制）
app.use(express.urlencoded({ extended: true }))    // URL 编码解析
app.use(morgan('dev'))                              // 请求日志（控制台输出）

// 静态文件服务
const MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(__dirname, '..', 'data', 'uploads', 'photos')
const MEDIA_URL = process.env.MEDIA_URL || '/media'
app.use(MEDIA_URL, express.static(MEDIA_ROOT))

// API 路由
app.use('/api', require('./routes'))

// 健康检查端点
app.get('/health', async (req, res) => {
  const health = {
    ok: true,
    timestamp: new Date().toISOString(),
    services: {}
  }

  // 检查数据库连接
  try {
    const db = await getDb()
    await db.admin().ping()
    health.services.database = 'ok'
  } catch (error) {
    health.ok = false
    health.services.database = 'error: ' + error.message
  }

  // 检查模型文件
  const MODEL_TARGET_PATH = process.env.MODEL_TARGET_PATH || 
    path.join(__dirname, '..', 'models', 'resnet50_xjr.pth')
  const MODEL_HAT_PATH = process.env.MODEL_HAT_PATH || 
    path.join(__dirname, '..', 'models', 'resnet50_tj.pth')
  
  health.services.models = {
    target: fs.existsSync(MODEL_TARGET_PATH) ? 'ok' : 'not found',
    hat: fs.existsSync(MODEL_HAT_PATH) ? 'ok' : 'not found'
  }

  if (!health.services.models.target || !health.services.models.hat) {
    health.ok = false
  }

  const statusCode = health.ok ? 200 : 503
  res.status(statusCode).json(health)
})

// 错误处理中间件（必须放在最后）
app.use(errorHandler)

// ========== 启动时检查 ==========
function checkStartupRequirements() {
  console.log('🔍 检查启动要求...')
  
  // 检查模型文件
  const MODEL_TARGET_PATH = process.env.MODEL_TARGET_PATH || 
    path.join(__dirname, '..', 'models', 'resnet50_xjr.pth')
  const MODEL_HAT_PATH = process.env.MODEL_HAT_PATH || 
    path.join(__dirname, '..', 'models', 'resnet50_tj.pth')
  
  if (!fs.existsSync(MODEL_TARGET_PATH)) {
    console.warn(`⚠️  警告: 目标检测模型文件不存在: ${MODEL_TARGET_PATH}`)
  } else {
    console.log(`✅ 目标检测模型文件存在: ${MODEL_TARGET_PATH}`)
  }
  
  if (!fs.existsSync(MODEL_HAT_PATH)) {
    console.warn(`⚠️  警告: 头巾检测模型文件不存在: ${MODEL_HAT_PATH}`)
  } else {
    console.log(`✅ 头巾检测模型文件存在: ${MODEL_HAT_PATH}`)
  }
  
  // 检查上传目录
  const UPLOAD_DIR = process.env.UPLOAD_DIR || 
    path.join(__dirname, '..', 'data', 'uploads', 'photos')
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    console.log(`✅ 创建上传目录: ${UPLOAD_DIR}`)
  } else {
    console.log(`✅ 上传目录存在: ${UPLOAD_DIR}`)
  }
  
  // 检查 Python 命令（异步检查，不阻塞启动）
  const PYTHON_CMD = process.env.PYTHON_CMD || 'python'
  const pythonTest = spawn(PYTHON_CMD, ['--version'], { stdio: 'pipe' })
  pythonTest.on('error', () => {
    console.warn(`⚠️  警告: Python 命令不可用: ${PYTHON_CMD}`)
    console.warn(`   请确保 Python 已安装并配置在 PATH 中，或设置 PYTHON_CMD 环境变量`)
  })
  pythonTest.on('close', (code) => {
    if (code === 0) {
      console.log(`✅ Python 命令可用: ${PYTHON_CMD}`)
    }
  })
  
  // 检查推理脚本
  const INFERENCE_SCRIPT = process.env.INFERENCE_SCRIPT || 
    path.join(__dirname, '..', 'scripts', 'inference.py')
  if (!fs.existsSync(INFERENCE_SCRIPT)) {
    console.warn(`⚠️  警告: 推理脚本不存在: ${INFERENCE_SCRIPT}`)
  } else {
    console.log(`✅ 推理脚本存在: ${INFERENCE_SCRIPT}`)
  }
  
  console.log('')
}

// ========== 启动服务器 ==========
async function startServer() {
  try {
    // 1. 检查启动要求
    checkStartupRequirements()
    
    // 2. 初始化数据库连接
    console.log('📦 初始化数据库连接...')
    await connect()
    console.log('✅ 数据库连接成功\n')
    
    // 3. 启动 HTTP 服务器
    const host = process.env.SERVER_HOST || '127.0.0.1'
    const port = Number(process.env.SERVER_PORT || 8001)
    
    app.listen(port, host, () => {
      console.log('='.repeat(60))
      console.log(`🚀 服务器启动成功！`)
      console.log(`   地址: http://${host}:${port}`)
      console.log(`   环境: ${process.env.NODE_ENV || 'development'}`)
      console.log('='.repeat(60))
    })
  } catch (error) {
    console.error('❌ 启动失败:', error.message)
    console.error(error)
    process.exit(1)
  }
}

// 启动应用
startServer()

