/**
 * API 路由定义
 */

const { Router } = require('express')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const photoService = require('./services/photoService')
const folderService = require('./services/folderService')
const statsService = require('./services/statsService')
const inferenceService = require('./services/inferenceService')
const { getCollection } = require('./utils/db')
const { ObjectId } = require('mongodb')
// 已移除上传限流，允许批量上传

const router = Router()

// 配置上传目录
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'data', 'uploads', 'photos')
const MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(__dirname, '..', 'data', 'uploads', 'photos')

// 确保目录存在
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

// 配置 multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname)
    // 使用 crypto 生成 UUID v4
    const uuid = crypto.randomUUID ? crypto.randomUUID() : 
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0
        const v = c === 'x' ? r : (r & 0x3 | 0x8)
        return v.toString(16)
      })
    const filename = `${uuid}${ext}`
    cb(null, filename)
  },
})

// 文件类型过滤
const fileFilter = (req, file, cb) => {
  // 允许的图片类型
  const allowedTypes = /jpeg|jpg|png|gif|bmp|webp/i
  const extname = allowedTypes.test(path.extname(file.originalname))
  const mimetype = allowedTypes.test(file.mimetype)
  
  if (extname && mimetype) {
    cb(null, true)
  } else {
    cb(new Error('只允许上传图片文件（jpeg, jpg, png, gif, bmp, webp）'))
  }
}

const upload = multer({ 
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  }
})

// Multer 错误处理中间件
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    console.error('Multer 错误:', {
      code: err.code,
      message: err.message,
      field: err.field
    })
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: '文件过大',
        message: '文件大小不能超过 10MB'
      })
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: '文件字段名错误',
        message: '请使用字段名 "photo" 上传文件'
      })
    }
    return res.status(400).json({
      error: '文件上传错误',
      message: err.message,
      code: err.code
    })
  }
  if (err) {
    console.error('文件过滤错误:', err.message)
    return res.status(400).json({
      error: '上传失败',
      message: err.message
    })
  }
  next()
}

// ==================== 图片相关 ====================

/**
 * 获取图片列表
 * GET /api/photos
 */
router.get('/photos', async (req, res) => {
  try {
    const page = parseInt(req.query.page || '1', 10)
    const pageSize = parseInt(req.query.page_size || '12', 10)
    const category = req.query.category
    const search = req.query.search

    const result = await photoService.getPhotos({ page, pageSize, category, search })
    res.json(result)
  } catch (error) {
    console.error('获取图片列表失败:', error)
    res.status(500).json({ 
      status: false,
      msg: '获取图片列表失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
})

/**
 * 获取图片详情
 * POST /api/photo-detail
 */
router.post('/photo-detail', async (req, res) => {
  try {
    const { id } = req.body

    if (!id) {
      return res.status(400).json({ detail: '缺少id' })
    }

    const person = await photoService.getPhotoDetail(id)
    if (!person) {
      return res.status(404).json({ detail: '未找到该人员' })
    }

    res.json(person)
  } catch (error) {
    console.error('获取图片详情失败:', error.message)
    res.status(500).json({ detail: error.message })
  }
})

/**
 * 删除图片
 * DELETE /api/photos
 */
router.delete('/photos', async (req, res) => {
  try {
    const { id } = req.body

    if (!id) {
      return res.status(400).json({ detail: '缺少id' })
    }

    await photoService.deletePhoto(id)
    res.status(204).json({ detail: '删除成功' })
  } catch (error) {
    console.error('删除图片失败:', error.message)
    if (error.message === '未找到该人员') {
      return res.status(404).json({ detail: error.message })
    }
    res.status(500).json({ detail: error.message })
  }
})

/**
 * 更新图片信息
 * PUT /api/photos
 */
router.put('/photos', async (req, res) => {
  try {
    const { id, ...data } = req.body

    if (!id) {
      return res.status(400).json({ detail: '缺少id' })
    }

    await photoService.updatePhoto(id, data)
    res.json({ detail: '更新成功' })
  } catch (error) {
    console.error('更新图片信息失败:', error.message)
    if (error.message === '未找到该人员') {
      return res.status(404).json({ detail: error.message })
    }
    res.status(500).json({ detail: error.message })
  }
})

/**
 * 获取文件夹下的图片列表
 * GET /api/folder-photos
 */
router.get('/folder-photos', async (req, res) => {
  try {
    const folder = req.query.folder
    const page = parseInt(req.query.page || '1', 10)
    const pageSize = parseInt(req.query.page_size || '20', 10)
    const category = req.query.category
    const search = req.query.search

    if (!folder) {
      return res.status(400).json({ error: '缺少文件夹参数' })
    }

    const result = await photoService.getPhotosByFolder({
      folder,
      page,
      pageSize,
      category,
      search,
    })
    res.json(result)
  } catch (error) {
    console.error('获取文件夹图片列表失败:', error.message)
    res.status(500).json({ error: error.message })
  }
})

// ==================== 文件夹相关 ====================

/**
 * 获取文件夹列表
 * GET /api/folders
 */
router.get('/folders', async (req, res) => {
  try {
    const checkName = req.query.check_name

    if (checkName) {
      // 检查文件夹名是否存在
      const exists = await folderService.checkFolderExists(checkName)
      return res.json({ exists })
    }

    const page = parseInt(req.query.page || '1', 10)
    const pageSize = parseInt(req.query.page_size || '12', 10)

    const result = await folderService.getFolders({ page, pageSize })
    res.json(result)
  } catch (error) {
    console.error('获取文件夹列表失败:', error)
    res.status(500).json({ 
      status: false,
      msg: '获取文件夹列表失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
})

/**
 * 删除文件夹
 * DELETE /api/folders
 */
router.delete('/folders', async (req, res) => {
  try {
    const { folder } = req.body

    if (!folder) {
      return res.status(400).json({ success: false, msg: 'No folder specified' })
    }

    await folderService.deleteFolder(folder)
    res.json({ success: true })
  } catch (error) {
    console.error('删除文件夹失败:', error.message)
    if (error.message === 'Folder not found') {
      return res.status(404).json({ success: false, msg: error.message })
    }
    res.status(500).json({ success: false, msg: error.message })
  }
})

// ==================== 统计相关 ====================

/**
 * 获取上传统计
 * GET /api/photo-upload/stats?folder=2025-12-08
 */
router.get('/photo-upload/stats', async (req, res) => {
  try {
    const folder = req.query.folder || null // 可选的文件夹参数
    const result = await statsService.getUploadStats(folder)
    res.json(result)
  } catch (error) {
    console.error('获取统计失败:', error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * 获取近一周统计
 * GET /api/photo-upload/weekly-stats
 */
router.get('/photo-upload/weekly-stats', async (req, res) => {
  try {
    const result = await statsService.getWeeklyStats()
    res.json(result)
  } catch (error) {
    console.error('获取近一周统计失败:', error.message)
    res.status(500).json({ error: error.message })
  }
})

// ==================== 图片上传 ====================

/**
 * 上传图片并进行识别
 * POST /api/photo-upload
 */
router.post('/photo-upload', upload.single('photo'), handleMulterError, async (req, res) => {
  try {
    // 检查文件是否存在
    if (!req.file) {
      console.error('上传失败: 未检测到文件', {
        method: req.method,
        url: req.url,
        headers: {
          'content-type': req.headers['content-type'],
          'content-length': req.headers['content-length']
        },
        body: Object.keys(req.body),
        files: req.files ? Object.keys(req.files) : 'no files object'
      })
      return res.status(400).json({ 
        error: '未检测到图片文件',
        message: '请确保使用 multipart/form-data 格式上传，字段名为 "photo"',
        debug: {
          contentType: req.headers['content-type'],
          hasBody: !!req.body,
          bodyKeys: Object.keys(req.body || {})
        }
      })
    }

    console.log('✅ 收到上传文件:', {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      path: req.file.path
    })

    const filePath = req.file.path
    const filename = req.file.filename
    const originalName = req.file.originalname

    // 从文件名中提取身份证号（如果存在）
    let idCardNumber = null
    const idCardMatch = originalName.match(/(\d{17}[\dX])/)
    if (idCardMatch) {
      idCardNumber = idCardMatch[1]
    }

    // 调用推理服务
    let inferenceResult
    try {
      console.log('🔍 开始调用推理服务:', filePath)
      inferenceResult = await inferenceService.inferImage(filePath)
      console.log('✅ 推理成功:', inferenceResult)
    } catch (error) {
      console.error('❌ 推理失败:', {
        error: error.message,
        stack: error.stack,
        filePath: filePath
      })
      // 如果推理失败，删除已上传的文件
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
        console.log('🗑️  已删除失败的文件:', filePath)
      }
      return res.status(400).json({
        message: `识别失败: ${error.message}`,
        error: error.message
      })
    }

    const { is_target, has_hat } = inferenceResult

    // 自动创建日期文件夹（YYYY-MM-DD格式）
    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const folderIdStr = await folderService.createFolderIfNotExists(dateStr)
    const folderId = new ObjectId(folderIdStr) // 转换为 ObjectId

    // 生成 UUID
    const photoUuid = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : 
      'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0
        const v = c === 'x' ? r : (r & 0x3 | 0x8)
        return v.toString(16)
      })

    // 保存到数据库（直接插入，不更新）
    try {
      const personCollection = await getCollection('person')
      
      // 直接插入新记录（不去重，统计时会去重）
      const result = await personCollection.insertOne({
        uuid: photoUuid,
        name: '', // name 待识别
        id_card_number: idCardNumber || '',
        gender: null, // gender 待识别
        photo: `photos/${filename}`, // photo 路径
        address: '', // address 相似度
        is_target: is_target ? 1 : 0,
        has_hat: has_hat ? 1 : 0,
        folder_id: folderId,
        detect_time: new Date(),
        created_at: new Date(),
      })

      console.log('✅ 上传成功:', {
        uuid: photoUuid,
        id: result.insertedId.toString(),
        is_target,
        has_hat
      })

      res.status(201).json({
        message: '上传成功',
        uuid: photoUuid,
        is_target: is_target,
        has_hat: has_hat,
        id: result.insertedId.toString()
      })
    } catch (dbError) {
      // 如果数据库保存失败，删除已上传的文件
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }

      throw dbError
    }
  } catch (error) {
    console.error('❌ 上传图片失败:', {
      error: error.message,
      stack: error.stack,
      name: error.name
    })
    res.status(500).json({
      error: error.message || '上传图片失败',
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    })
  }
})

module.exports = router

