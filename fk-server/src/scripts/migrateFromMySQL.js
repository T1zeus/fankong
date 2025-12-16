/**
 * 从 MySQL 迁移所有表数据到 MongoDB
 * 使用方法: node src/scripts/migrateFromMySQL.js
 */

require('dotenv').config()
const mysql = require('mysql2/promise')
const { MongoClient, ObjectId } = require('mongodb')
const { getDb } = require('../utils/db')

// MySQL 配置
const MYSQL_CONFIG = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_DATABASE || 'llm_local',
}

// MongoDB 配置
const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://127.0.0.1:27017'
const MONGODB_DB = process.env.DB_DATABASE || 'llm_local'

/**
 * 迁移单个表的数据
 */
async function migrateTable(mysqlConn, mongoDb, tableName, collectionName, idField = 'id') {
  console.log(`\n📦 迁移表: ${tableName} -> ${collectionName}`)
  
  try {
    // 从 MySQL 读取数据
    const [rows] = await mysqlConn.execute(`SELECT * FROM ${tableName}`)
    
    if (rows.length === 0) {
      console.log(`  ℹ️  表 ${tableName} 为空，跳过`)
      return 0
    }
    
    // 转换数据格式
    const documents = rows.map(row => {
      const doc = { ...row }
      
      // 转换 ID 字段（如果需要）
      if (idField === 'id' && doc.id) {
        // 保留原始 ID 作为 _mysql_id，MongoDB 会自动生成 _id
        doc._mysql_id = doc.id
        delete doc.id
      }
      
      // 转换日期字段
      Object.keys(doc).forEach(key => {
        if (doc[key] instanceof Date) {
          doc[key] = new Date(doc[key])
        } else if (doc[key] === null) {
          // 保持 null
        } else if (typeof doc[key] === 'string' && /^\d{4}-\d{2}-\d{2}/.test(doc[key])) {
          // 尝试解析日期字符串
          const date = new Date(doc[key])
          if (!isNaN(date.getTime())) {
            doc[key] = date
          }
        }
      })
      
      return doc
    })
    
    // 插入到 MongoDB
    const collection = mongoDb.collection(collectionName)
    
    // 如果集合已有数据，先清空（可选，谨慎使用）
    const existingCount = await collection.countDocuments()
    if (existingCount > 0) {
      console.log(`  ⚠️  集合 ${collectionName} 已有 ${existingCount} 条记录`)
      const clear = process.env.CLEAR_EXISTING === 'true'
      if (clear) {
        await collection.deleteMany({})
        console.log(`  🗑️  已清空现有数据`)
      } else {
        console.log(`  ⏭️  跳过迁移（使用 CLEAR_EXISTING=true 强制清空）`)
        return 0
      }
    }
    
    if (documents.length > 0) {
      await collection.insertMany(documents)
      console.log(`  ✅ 成功迁移 ${documents.length} 条记录`)
      return documents.length
    }
    
    return 0
  } catch (error) {
    console.error(`  ❌ 迁移失败: ${error.message}`)
    throw error
  }
}

/**
 * 主迁移函数
 */
async function migrate() {
  console.log('='.repeat(70))
  console.log('MySQL 到 MongoDB 数据迁移')
  console.log('='.repeat(70))
  
  let mysqlConn = null
  let mongoClient = null
  
  try {
    // 连接 MySQL
    console.log('\n📡 连接 MySQL...')
    mysqlConn = await mysql.createConnection(MYSQL_CONFIG)
    console.log('✅ MySQL 连接成功')
    
    // 连接 MongoDB
    console.log('\n📡 连接 MongoDB...')
    mongoClient = new MongoClient(MONGODB_URL)
    await mongoClient.connect()
    const mongoDb = mongoClient.db(MONGODB_DB)
    console.log('✅ MongoDB 连接成功')
    
    // 定义表映射关系（MySQL 表名 -> MongoDB 集合名）
    const tableMappings = [
      // 核心业务表
      { mysql: 'LLM_api_userinfo', mongo: 'userinfo' },
      { mysql: 'LLM_api_folder', mongo: 'folder' },
      { mysql: 'LLM_api_person', mongo: 'person' },
      
      // 其他业务表
      { mysql: 'LLM_api_conversation', mongo: 'conversation' },
      { mysql: 'LLM_api_crimekeyword', mongo: 'crimekeyword' },
      { mysql: 'LLM_api_crimetype', mongo: 'crimetype' },
      { mysql: 'LLM_api_fileuploadrecord', mongo: 'fileuploadrecord' },
      { mysql: 'LLM_api_judgmentrecord', mongo: 'judgmentrecord' },
      { mysql: 'LLM_api_message', mongo: 'message' },
      { mysql: 'LLM_api_testmessagerecord', mongo: 'testmessagerecord' },
      { mysql: 'LLM_api_uploadinfo', mongo: 'uploadinfo' },
      { mysql: 'LLM_api_userpair', mongo: 'userpair' },
      { mysql: 'LLM_api_wxuser', mongo: 'wxuser' },
    ]
    
    let totalMigrated = 0
    
    // 迁移每个表
    for (const mapping of tableMappings) {
      try {
        const count = await migrateTable(mysqlConn, mongoDb, mapping.mysql, mapping.mongo)
        totalMigrated += count
      } catch (error) {
        console.error(`\n❌ 迁移表 ${mapping.mysql} 时出错:`, error.message)
        // 继续迁移其他表
      }
    }
    
    console.log('\n' + '='.repeat(70))
    console.log(`✅ 迁移完成！共迁移 ${totalMigrated} 条记录`)
    console.log('='.repeat(70))
    
  } catch (error) {
    console.error('\n❌ 迁移失败:', error)
    throw error
  } finally {
    // 关闭连接
    if (mysqlConn) {
      await mysqlConn.end()
      console.log('\n📡 MySQL 连接已关闭')
    }
    if (mongoClient) {
      await mongoClient.close()
      console.log('📡 MongoDB 连接已关闭')
    }
  }
}

// 运行迁移
if (require.main === module) {
  migrate()
    .then(() => {
      console.log('\n✅ 迁移脚本执行完成')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ 迁移脚本执行失败:', error)
      process.exit(1)
    })
}

module.exports = { migrate }

