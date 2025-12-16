/**
 * 统计服务
 * 处理各种统计数据
 */

const { getCollection } = require('../utils/db')
const { ObjectId } = require('mongodb')
const dayjs = require('dayjs')

/**
 * 获取上传统计（按日期+编号去重）
 * @param {string} folder - 文件夹名称（可选，如果提供则只统计该文件夹）
 * @returns {Promise<Object>} 统计数据
 */
async function getUploadStats(folder = null) {
  const personCollection = await getCollection('person')
  const folderCollection = await getCollection('folder')
  
  // 如果指定了文件夹，先查找文件夹ID
  let folderId = null
  if (folder) {
    const folderDoc = await folderCollection.findOne({ name: folder })
    if (!folderDoc) {
      // 文件夹不存在，返回空统计
      return {
        pie: {
          戴头巾的目标人员: 0,
          目标人员: 0,
          戴头巾: 0,
          其他: 0,
        },
        bar: [0, 0, 0, 0],
      }
    }
    folderId = folderDoc._id
  }
  
  // 使用聚合管道按 id_card_number 去重统计
  // 如果 id_card_number 为空，则不去重（使用 _id 作为唯一标识）
  const pipeline = []
  
  // 如果指定了文件夹，添加筛选条件
  if (folderId) {
    pipeline.push({
      $match: {
        $or: [
          { folder_id: folderId },
          { folder_id: folderId.toString() },
          { folder_id: new ObjectId(folderId) }
        ]
      }
    })
  }
  
  // 先按 detect_time 排序，确保最新记录在后面
  pipeline.push({
    $sort: { detect_time: 1, created_at: 1 }
  })
  
  // 添加分组键字段：只按 id_card_number 去重（如果编号为空，使用 _id）
  pipeline.push({
    $addFields: {
      groupKey: {
        $cond: [
          { $and: [{ $ne: ['$id_card_number', null] }, { $ne: ['$id_card_number', ''] }] },
          '$id_card_number', // 只按编号去重
          { $toString: '$_id' } // 如果编号为空，使用 _id
        ]
      }
    }
  })
  
  // 按分组键去重（相同编号算作一个人），保留最新的记录
  pipeline.push({
    $group: {
      _id: '$groupKey',
      folder_id: { $first: '$folder_id' },
      // 保留最新的记录信息（因为已经排序，$last 就是最新的）
      is_target: { $last: '$is_target' },
      has_hat: { $last: '$has_hat' },
      detect_time: { $max: '$detect_time' }
    }
  })
  
  // 统计各类人数
  pipeline.push({
    $group: {
      _id: null,
      target_with_hat: {
        $sum: {
          $cond: [
            { $and: [{ $eq: ['$is_target', 1] }, { $eq: ['$has_hat', 1] }] },
            1,
            0
          ]
        }
      },
      target_total: {
        $sum: { $cond: [{ $eq: ['$is_target', 1] }, 1, 0] }
      },
      hat_total: {
        $sum: { $cond: [{ $eq: ['$has_hat', 1] }, 1, 0] }
      },
      other: {
        $sum: {
          $cond: [
            { $and: [{ $eq: ['$is_target', 0] }, { $eq: ['$has_hat', 0] }] },
            1,
            0
          ]
        }
      }
    }
  })
  
  const result = await personCollection.aggregate(pipeline).toArray()
  const stats = result[0] || {
    target_with_hat: 0,
    target_total: 0,
    hat_total: 0,
    other: 0
  }
  
  return {
    pie: {
      戴头巾的目标人员: stats.target_with_hat || 0,
      目标人员: stats.target_total || 0,
      戴头巾: stats.hat_total || 0,
      其他: stats.other || 0,
    },
    bar: [
      stats.target_with_hat || 0,
      stats.target_total || 0,
      stats.hat_total || 0,
      stats.other || 0,
    ],
  }
}

/**
 * 获取近一周统计
 * @returns {Promise<Object>} 近一周统计数据
 */
async function getWeeklyStats() {
  const personCollection = await getCollection('person')
  
  // 生成近7天的日期数组
  const dates = []
  const today = dayjs()
  for (let i = 6; i >= 0; i--) {
    dates.push(today.subtract(i, 'day').format('YYYY-MM-DD'))
  }
  
  // 初始化结果对象
  const stats = {
    '戴头巾的目标人员': new Array(7).fill(0),
    '目标人员': new Array(7).fill(0),
    '戴头巾': new Array(7).fill(0),
    '其他': new Array(7).fill(0),
  }
  
  const startDate = today.subtract(6, 'day').startOf('day').toDate()
  
  try {
    // 使用与 getUploadStats 相同的统计逻辑，按文件夹日期分组
    // 对每一天，按编号去重（每天内相同编号只算一次），使用最新记录的分类信息
    const pipeline = [
      {
        $match: {
          detect_time: { $gte: startDate },
          folder_id: { $ne: null } // 只统计有文件夹的记录
        }
      },
      // 关联文件夹表，获取文件夹名称（日期）
      {
        $lookup: {
          from: 'folder',
          localField: 'folder_id',
          foreignField: '_id',
          as: 'folderInfo'
        }
      },
      {
        $unwind: {
          path: '$folderInfo',
          preserveNullAndEmptyArrays: false // 只保留有文件夹信息的记录
        }
      },
      // 先按 detect_time 排序，确保最新记录在后面
      {
        $sort: { detect_time: 1, created_at: 1 }
      },
      {
        // 使用文件夹名称作为日期（与文件夹统计保持一致）
        $addFields: {
          dateStr: '$folderInfo.name', // 使用文件夹名称作为日期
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
        // 第一步：按日期+编号去重（同一天内，相同编号算作一个人），保留最新的记录
        $group: {
          _id: {
            date: '$dateStr',
            groupKey: '$groupKey'
          },
          // 保留最新的记录信息（因为已经排序，$last 就是最新的）
          is_target: { $last: '$is_target' },
          has_hat: { $last: '$has_hat' },
          detect_time: { $max: '$detect_time' }
        }
      },
      {
        // 第二步：按日期分组统计（使用与 getUploadStats 相同的分类逻辑）
        $group: {
          _id: '$_id.date',
          target_with_hat: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_target', 1] }, { $eq: ['$has_hat', 1] }] },
                1,
                0
              ]
            }
          },
          target_total: {
            $sum: { $cond: [{ $eq: ['$is_target', 1] }, 1, 0] }
          },
          hat_total: {
            $sum: { $cond: [{ $eq: ['$has_hat', 1] }, 1, 0] }
          },
          other: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_target', 0] }, { $eq: ['$has_hat', 0] }] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]
    
    const results = await personCollection.aggregate(pipeline).toArray()
    
    // 填充统计数据
    results.forEach(row => {
      const dateIndex = dates.indexOf(row._id)
      if (dateIndex !== -1) {
        const targetWithHat = row.target_with_hat || 0
        const targetTotal = row.target_total || 0
        const hatTotal = row.hat_total || 0
        const other = row.other || 0
        
        stats['戴头巾的目标人员'][dateIndex] = targetWithHat
        stats['目标人员'][dateIndex] = targetTotal  // 改为总数（包括戴头巾和不戴头巾的目标人员）
        stats['戴头巾'][dateIndex] = hatTotal        // 改为总数（包括目标人员和非目标人员）
        stats['其他'][dateIndex] = other
      }
    })
  } catch (error) {
    console.error('查询近一周统计失败:', error)
    // 如果查询失败，返回全0数组
  }
  
  return stats
}

module.exports = {
  getUploadStats,
  getWeeklyStats,
}
