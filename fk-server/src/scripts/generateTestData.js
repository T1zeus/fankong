/**
 * 生成测试数据脚本
 * 创建指定日期的文件夹和一些人员识别结果
 * 
 * 使用方法:
 *   node src/scripts/generateTestData.js              # 生成今天的数据
 *   node src/scripts/generateTestData.js 2025-12-09   # 生成指定日期的数据
 */

require('dotenv').config()
const { getCollection } = require('../utils/db')
const { connect, close } = require('../utils/db')
const { ObjectId } = require('mongodb')
const dayjs = require('dayjs')

// 从命令行参数获取日期，如果没有则使用今天
// 用法: node generateTestData.js 2025-12-09
const targetDate = process.argv[2] || dayjs().format('YYYY-MM-DD')
const targetDay = dayjs(targetDate)

// 验证日期格式
if (!targetDay.isValid()) {
  console.error('❌ 日期格式错误，请使用 YYYY-MM-DD 格式，例如: 2025-12-09')
  process.exit(1)
}

const dateStr = targetDay.format('YYYY-MM-DD')

// 测试数据：模拟不同的人员识别结果
const testPersons = [
  // 戴头巾的目标人员
  { id_card_number: '110101199001011234', is_target: 1, has_hat: 1, name: '张三' },
  { id_card_number: '110101199002021234', is_target: 1, has_hat: 1, name: '李四' },
  { id_card_number: '110101199003031234', is_target: 1, has_hat: 1, name: '王五' },
  
  // 目标人员（不戴头巾）
  { id_card_number: '110101199004041234', is_target: 1, has_hat: 0, name: '赵六' },
  { id_card_number: '110101199005051234', is_target: 1, has_hat: 0, name: '钱七' },
  { id_card_number: '110101199006061234', is_target: 1, has_hat: 0, name: '孙八' },
  { id_card_number: '110101199007071234', is_target: 1, has_hat: 0, name: '周九' },
  
  // 戴头巾（非目标人员）
  { id_card_number: '110101199008081234', is_target: 0, has_hat: 1, name: '吴十' },
  { id_card_number: '110101199009091234', is_target: 0, has_hat: 1, name: '郑一' },
  { id_card_number: '110101199010101234', is_target: 0, has_hat: 1, name: '王二' },
  
  // 其他（非目标，不戴头巾）
  { id_card_number: '110101199011111234', is_target: 0, has_hat: 0, name: '李三' },
  { id_card_number: '110101199012121234', is_target: 0, has_hat: 0, name: '张四' },
  { id_card_number: '', is_target: 0, has_hat: 0, name: '未知人员1' }, // 无编号
  { id_card_number: '', is_target: 0, has_hat: 0, name: '未知人员2' }, // 无编号
  
  // 重复编号（用于测试去重）
  { id_card_number: '110101199001011234', is_target: 1, has_hat: 1, name: '张三（重复）' }, // 与第一个重复
  { id_card_number: '110101199004041234', is_target: 1, has_hat: 0, name: '赵六（重复）' }, // 与第四个重复
]

async function generateTestData() {
  try {
    console.log('='.repeat(60))
    console.log('开始生成测试数据')
    console.log('='.repeat(60))
    console.log('')

    // 连接数据库
    await connect()
    console.log('✅ 数据库连接成功\n')

    const folderCollection = await getCollection('folder')
    const personCollection = await getCollection('person')

    // 1. 创建或获取今天的日期文件夹
    console.log(`📁 创建/获取日期文件夹: ${dateStr}`)
    let folder = await folderCollection.findOne({ name: dateStr })
    
    if (!folder) {
      const result = await folderCollection.insertOne({
        name: dateStr,
        created_at: targetDay.toDate(),
      })
      folder = await folderCollection.findOne({ _id: result.insertedId })
      console.log(`  ✅ 创建文件夹: ${dateStr}`)
    } else {
      console.log(`  ✅ 文件夹已存在: ${dateStr}`)
    }

    const folderId = folder._id
    console.log(`  📋 文件夹ID: ${folderId.toString()}\n`)

    // 2. 检查是否已有数据
    const existingCount = await personCollection.countDocuments({
      folder_id: folderId
    })
    
    if (existingCount > 0) {
      console.log(`⚠️  警告: 文件夹 ${dateStr} 中已有 ${existingCount} 条记录`)
      console.log('   是否继续？(将添加新数据，不会删除现有数据)')
      console.log('')
    }

    // 3. 生成人员记录
    console.log('📝 开始生成人员记录...')
    let insertedCount = 0
    let skippedCount = 0

    for (let i = 0; i < testPersons.length; i++) {
      const person = testPersons[i]
      
      // 生成 UUID
      const uuid = `test_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`
      
      // 生成模拟的图片路径
      const photoPath = `photos/test_${person.id_card_number || uuid}.jpg`
      
      // 生成检测时间（指定日期的不同时间点）
      const detectTime = targetDay
        .hour(Math.floor(Math.random() * 24))
        .minute(Math.floor(Math.random() * 60))
        .second(Math.floor(Math.random() * 60))
        .toDate()

      try {
        await personCollection.insertOne({
          uuid: uuid,
          name: person.name || '',
          id_card_number: person.id_card_number || '',
          gender: null,
          photo: photoPath,
          address: '',
          is_target: person.is_target,
          has_hat: person.has_hat,
          folder_id: folderId,
          detect_time: detectTime,
          created_at: new Date(),
        })
        insertedCount++
        console.log(`  ✅ [${i + 1}/${testPersons.length}] ${person.name || '未知'} - ${person.id_card_number || '无编号'} - ${person.is_target ? '目标' : '非目标'} - ${person.has_hat ? '戴头巾' : '不戴头巾'}`)
      } catch (error) {
        console.error(`  ❌ [${i + 1}/${testPersons.length}] 插入失败:`, error.message)
        skippedCount++
      }
    }

    console.log('')
    console.log('='.repeat(60))
    console.log('✅ 测试数据生成完成！')
    console.log(`   文件夹: ${dateStr}`)
    console.log(`   成功插入: ${insertedCount} 条记录`)
    if (skippedCount > 0) {
      console.log(`   失败: ${skippedCount} 条记录`)
    }
    console.log('')
    console.log('📊 数据统计：')
    
    // 统计各类人数
    const stats = await personCollection.aggregate([
      {
        $match: {
          folder_id: folderId
        }
      },
      {
        $addFields: {
          groupKey: {
            $cond: [
              { $and: [{ $ne: ['$id_card_number', null] }, { $ne: ['$id_card_number', ''] }] },
              '$id_card_number',
              { $toString: '$_id' }
            ]
          }
        }
      },
      {
        $group: {
          _id: '$groupKey',
          is_target: { $last: '$is_target' },
          has_hat: { $last: '$has_hat' }
        }
      },
      {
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
      }
    ]).toArray()

    const stat = stats[0] || { target_with_hat: 0, target_total: 0, hat_total: 0, other: 0 }
    console.log(`   戴头巾的目标人员: ${stat.target_with_hat || 0} 人`)
    console.log(`   目标人员（总数）: ${stat.target_total || 0} 人`)
    console.log(`   戴头巾（总数）: ${stat.hat_total || 0} 人`)
    console.log(`   其他: ${stat.other || 0} 人`)
    console.log('='.repeat(60))

  } catch (error) {
    console.error('❌ 生成测试数据失败:', error)
    throw error
  } finally {
    await close()
  }
}

// 执行生成
if (require.main === module) {
  generateTestData()
    .then(() => {
      process.exit(0)
    })
    .catch((error) => {
      console.error('生成失败:', error)
      process.exit(1)
    })
}

module.exports = { generateTestData }

