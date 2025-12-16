/**
 * 文件夹服务
 * 处理文件夹的增删改查
 */

const { getCollection } = require('../utils/db')
const { ObjectId } = require('mongodb')

/**
 * 检查文件夹是否存在
 * @param {string} name - 文件夹名称
 * @returns {Promise<boolean>} 是否存在
 */
async function checkFolderExists(name) {
  const folderCollection = await getCollection('folder')
  const folder = await folderCollection.findOne({ name })
  return folder !== null
}

/**
 * 获取文件夹列表（带统计信息）
 * @param {Object} options - 查询选项
 * @param {number} options.page - 页码
 * @param {number} options.pageSize - 每页数量
 * @returns {Promise<Object>} 文件夹列表和总数
 */
async function getFolders({ page = 1, pageSize = 12 }) {
  try {
    const folderCollection = await getCollection('folder')
    const personCollection = await getCollection('person')
    
    // 获取总数
    const total = await folderCollection.countDocuments({})
    
    // 分页查询
    const skip = (page - 1) * pageSize
    const folders = await folderCollection
      .find({})
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray()

    // 为每个文件夹获取统计信息（按编号去重）
    const foldersWithStats = await Promise.all(
      folders.map(async (f) => {
        const folderId = f._id
        
        // 使用聚合管道按 id_card_number 去重统计（相同编号算作一个人）
        const pipeline = [
          {
            $match: {
              $or: [
                { folder_id: folderId },
                { folder_id: folderId.toString() },
                { folder_id: new ObjectId(folderId) }
              ]
            }
          },
          {
            // 添加一个字段用于分组键：只按 id_card_number 去重（如果编号为空，使用 _id）
            $addFields: {
              groupKey: {
                $cond: [
                  { $and: [{ $ne: ['$id_card_number', null] }, { $ne: ['$id_card_number', ''] }] },
                  '$id_card_number', // 只按编号去重
                  { $toString: '$_id' } // 如果编号为空，使用 _id
                ]
              }
            }
          },
          {
            $group: {
              _id: '$groupKey'
            }
          },
          {
            $count: 'count'
          }
        ]
        
        const result = await personCollection.aggregate(pipeline).toArray()
        const count = result[0]?.count || 0
        
        return {
          id: f._id.toString(),
          name: f.name,
          count: count, // 该日期检测的人数（去重后）
          created_at: f.created_at
        }
      })
    )

    return {
      folders: foldersWithStats,
      total,
    }
  } catch (error) {
    console.error('获取文件夹列表失败:', error)
    throw error
  }
}

/**
 * 创建文件夹（如果不存在）
 * @param {string} name - 文件夹名称
 * @returns {Promise<string>} 文件夹ID（MongoDB ObjectId 字符串）
 */
async function createFolderIfNotExists(name) {
  const folderCollection = await getCollection('folder')
  
  const existing = await folderCollection.findOne({ name })
  
  if (existing) {
    return existing._id.toString()
  } else {
    // 创建新文件夹
    const result = await folderCollection.insertOne({
      name,
      created_at: new Date(),
    })
    
    return result.insertedId.toString()
  }
}

/**
 * 删除文件夹
 * @param {string} name - 文件夹名称
 * @returns {Promise<void>}
 */
async function deleteFolder(name) {
  const path = require('path')
  const fs = require('fs')
  const folderCollection = await getCollection('folder')
  const personCollection = await getCollection('person')
  
  const folder = await folderCollection.findOne({ name })
  if (!folder) {
    throw new Error('Folder not found')
  }
  
  const folderId = folder._id.toString()
  
  // 查找文件夹下的所有图片记录
  const persons = await personCollection.find({
    $or: [
      { folder_id: folderId },
      { folder_id: folderId.toString() },
      { folder_id: new ObjectId(folderId) }
    ]
  }).toArray()
  
  // 删除每个图片对应的文件
  const MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(__dirname, '..', '..', 'data', 'uploads', 'photos')
  for (const person of persons) {
    if (person.photo) {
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
  }
  
  // 删除文件夹下的所有图片记录
  await personCollection.deleteMany({
    $or: [
      { folder_id: folderId },
      { folder_id: folderId.toString() },
      { folder_id: new ObjectId(folderId) }
    ]
  })
  
  // 删除文件夹
  await folderCollection.deleteOne({ _id: folder._id })
}

module.exports = {
  checkFolderExists,
  getFolders,
  createFolderIfNotExists,
  deleteFolder,
}
