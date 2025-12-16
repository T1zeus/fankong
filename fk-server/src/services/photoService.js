/**
 * 图片服务
 * 处理图片的增删改查
 */

const { getCollection } = require('../utils/db')
const { ObjectId } = require('mongodb')

/**
 * 获取图片列表
 * @param {Object} options - 查询选项
 * @param {number} options.page - 页码
 * @param {number} options.pageSize - 每页数量
 * @param {string} options.category - 分类筛选
 * @param {string} options.search - 搜索关键词（姓名或身份证号）
 * @returns {Promise<Object>} 图片列表和总数
 */
async function getPhotos({ page = 1, pageSize = 12, category, search }) {
  const personCollection = await getCollection('person')
  
  // 构建分类条件
  const categoryConditions = {}
  if (category === 'target_with_headscarf') {
    categoryConditions.is_target = 1
    categoryConditions.has_hat = 1
  } else if (category === 'with_headscarf') {
    categoryConditions.has_hat = 1
  } else if (category === 'target') {
    categoryConditions.is_target = 1
  } else if (category === 'other') {
    categoryConditions.is_target = 0
    categoryConditions.has_hat = 0
  }
  
  // 构建搜索条件
  let searchConditions = null
  if (search && search.trim()) {
    const searchRegex = { $regex: search.trim(), $options: 'i' } // 不区分大小写
    searchConditions = {
      $or: [
        { name: searchRegex },
        { id_card_number: searchRegex }
      ]
    }
  }
  
  // 组合所有查询条件
  const query = {}
  const andConditions = []
  
  if (Object.keys(categoryConditions).length > 0) {
    andConditions.push(categoryConditions)
  }
  
  if (searchConditions) {
    andConditions.push(searchConditions)
  }
  
  // 如果只有一个条件，直接使用；否则使用 $and
  if (andConditions.length === 1) {
    Object.assign(query, andConditions[0])
  } else if (andConditions.length > 1) {
    query.$and = andConditions
  }
  
  // 获取总数
  const total = await personCollection.countDocuments(query)
  
  // 分页查询
  const skip = (page - 1) * pageSize
  const results = await personCollection
    .find(query)
    .sort({ detect_time: -1, created_at: -1 })
    .skip(skip)
    .limit(pageSize)
    .toArray()
  
  return {
    results: results.map((p) => ({
      id: p._id.toString(),
      name: p.name || '',
      id_card_number: p.id_card_number || '',
      gender: p.gender || '',
      address: p.address || '',
      photo: p.photo ? `/media/${p.photo.replace(/^photos\//, '')}` : '',
      scarf: p.has_hat === 1,
      detect_time: p.detect_time
        ? new Date(p.detect_time).toISOString().slice(0, 19).replace('T', ' ')
        : '',
    })),
    total,
  }
}

/**
 * 获取图片详情
 * @param {string} id - 图片ID（可以是 MongoDB _id 或 uuid）
 * @returns {Promise<Object|null>} 图片详情
 */
async function getPhotoDetail(id) {
  const personCollection = await getCollection('person')
  
  let query
  if (ObjectId.isValid(id)) {
    query = { _id: new ObjectId(id) }
  } else {
    query = { uuid: id }
  }
  
  const person = await personCollection.findOne(query)
  
  if (!person) {
    return null
  }
  
  return {
    id: person._id.toString(),
    name: person.name || '',
    id_card_number: person.id_card_number || '',
    gender: person.gender || '',
    address: person.address || '',
    photo: person.photo ? `/media/${person.photo.replace(/^photos\//, '')}` : '',
    is_target: person.is_target === 1,
    has_hat: person.has_hat === 1,
    detect_time: person.detect_time
      ? new Date(person.detect_time).toISOString()
      : '',
    longitude: null, // TODO: 从数据库获取
    latitude: null, // TODO: 从数据库获取
  }
}

/**
 * 删除图片
 * @param {string} id - 图片ID（可以是 MongoDB _id 或 uuid）
 * @returns {Promise<void>}
 */
async function deletePhoto(id) {
  const path = require('path')
  const fs = require('fs')
  const personCollection = await getCollection('person')
  
  let query
  if (ObjectId.isValid(id)) {
    query = { _id: new ObjectId(id) }
  } else {
    query = { uuid: id }
  }
  
  const person = await personCollection.findOne(query)
  
  if (!person) {
    throw new Error('未找到该人员')
  }
  
  // 删除文件
  if (person.photo) {
    const MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(__dirname, '..', '..', 'data', 'uploads', 'photos')
    // 移除路径前缀 'photos/' 如果存在
    const photoPath = person.photo.replace(/^photos\//, '')
    const filePath = path.join(MEDIA_ROOT, photoPath)
    
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath)
        console.log('已删除文件:', filePath)
      } catch (error) {
        console.error('删除文件失败:', filePath, error)
        // 继续执行，不因为文件删除失败而中断
      }
    }
  }

  // 删除数据库记录
  const result = await personCollection.deleteOne(query)
  
  if (result.deletedCount === 0) {
    throw new Error('删除失败')
  }
}

/**
 * 更新图片信息
 * @param {string} id - 图片ID（可以是 MongoDB _id 或 uuid）
 * @param {Object} data - 要更新的数据
 * @param {string} data.name - 姓名
 * @param {string} data.id_card_number - 身份证号
 * @param {string} data.gender - 性别
 * @param {string} data.address - 地址
 * @param {boolean} data.is_target - 是否为目标人员
 * @param {boolean} data.has_hat - 是否戴头巾
 * @returns {Promise<void>}
 */
async function updatePhoto(id, data) {
  const personCollection = await getCollection('person')
  
  let query
  if (ObjectId.isValid(id)) {
    query = { _id: new ObjectId(id) }
  } else {
    query = { uuid: id }
  }
  
  // 检查人员是否存在
  const person = await personCollection.findOne(query)
  if (!person) {
    throw new Error('未找到该人员')
  }
  
  // 构建更新数据
  const updateData = {}
  
  if (data.name !== undefined) {
    updateData.name = data.name || ''
  }
  if (data.id_card_number !== undefined) {
    updateData.id_card_number = data.id_card_number || ''
  }
  if (data.gender !== undefined) {
    updateData.gender = data.gender || null
  }
  if (data.address !== undefined) {
    updateData.address = data.address || ''
  }
  if (data.is_target !== undefined) {
    updateData.is_target = data.is_target ? 1 : 0
  }
  if (data.has_hat !== undefined) {
    updateData.has_hat = data.has_hat ? 1 : 0
  }
  
  // 更新数据库
  const result = await personCollection.updateOne(query, {
    $set: updateData
  })
  
  if (result.matchedCount === 0) {
    throw new Error('未找到该人员')
  }
  
  if (result.modifiedCount === 0) {
    console.log('数据未发生变化，无需更新')
  }
}

/**
 * 根据文件夹获取图片列表
 * @param {Object} options - 查询选项
 * @param {string} options.folder - 文件夹名称
 * @param {number} options.page - 页码
 * @param {number} options.pageSize - 每页数量
 * @param {string} options.category - 分类筛选
 * @param {string} options.search - 搜索关键词（姓名或身份证号）
 * @returns {Promise<Object>} 图片列表和总数
 */
async function getPhotosByFolder({ folder, page = 1, pageSize = 20, category, search }) {
  const personCollection = await getCollection('person')
  const folderCollection = await getCollection('folder')
  
  // 查找文件夹
  const folderDoc = await folderCollection.findOne({ name: folder })
  if (!folderDoc) {
    return { results: [], total: 0 }
  }
  
  const folderId = folderDoc._id
  
  // 构建基础查询条件（文件夹条件）
  const folderConditions = {
    $or: [
      { folder_id: folderId },
      { folder_id: folderId.toString() },
      { folder_id: new ObjectId(folderId) }
    ]
  }
  
  // 构建分类条件
  const categoryConditions = {}
  if (category === 'target_with_headscarf') {
    categoryConditions.is_target = 1
    categoryConditions.has_hat = 1
  } else if (category === 'with_headscarf') {
    categoryConditions.has_hat = 1
  } else if (category === 'target') {
    categoryConditions.is_target = 1
  } else if (category === 'other') {
    categoryConditions.is_target = 0
    categoryConditions.has_hat = 0
  }
  
  // 构建搜索条件
  let searchConditions = null
  if (search && search.trim()) {
    const searchRegex = { $regex: search.trim(), $options: 'i' } // 不区分大小写
    searchConditions = {
      $or: [
        { name: searchRegex },
        { id_card_number: searchRegex }
      ]
    }
  }
  
  // 组合所有查询条件
  const query = {}
  const andConditions = [folderConditions]
  
  if (Object.keys(categoryConditions).length > 0) {
    andConditions.push(categoryConditions)
  }
  
  if (searchConditions) {
    andConditions.push(searchConditions)
  }
  
  // 如果只有一个条件，直接使用；否则使用 $and
  if (andConditions.length === 1) {
    Object.assign(query, andConditions[0])
  } else {
    query.$and = andConditions
  }
  
  // 获取总数（显示所有记录，不去重）
  const total = await personCollection.countDocuments(query)
  
  // 分页查询（显示所有记录，不去重）
  const skip = (page - 1) * pageSize
  const results = await personCollection
    .find(query)
    .sort({ detect_time: -1, created_at: -1 })
    .skip(skip)
    .limit(pageSize)
    .toArray()
  
  return {
    results: results.map((p) => ({
      id: p._id.toString(),
      name: p.name || '',
      id_card_number: p.id_card_number || '',
      gender: p.gender || '',
      address: p.address || '',
      photo: p.photo ? `/media/${p.photo.replace(/^photos\//, '')}` : '',
      is_target: p.is_target === 1,
      has_hat: p.has_hat === 1,
      scarf: p.has_hat === 1, // 保持兼容
      folder: folder,
      detect_time: p.detect_time
        ? new Date(p.detect_time).toISOString()
        : '',
      is_target_text: p.is_target === 1 ? '是' : '否',
      has_hat_text: p.has_hat === 1 ? '是' : '否',
    })),
    total,
  }
}

module.exports = {
  getPhotos,
  getPhotoDetail,
  deletePhoto,
  updatePhoto,
  getPhotosByFolder,
}
