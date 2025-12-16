/**
 * MongoDB 数据库连接工具
 */

const { MongoClient } = require('mongodb')

const DB_CONFIG = {
  url: process.env.MONGODB_URL || 'mongodb://127.0.0.1:27017',
  database: process.env.DB_DATABASE || 'llm_local',
}

let client = null
let db = null

/**
 * 连接数据库
 */
async function connect() {
  if (client) {
    return db
  }

  try {
    client = new MongoClient(DB_CONFIG.url)
    await client.connect()
    db = client.db(DB_CONFIG.database)
    console.log('✅ MongoDB 连接成功')
    return db
  } catch (error) {
    console.error('❌ MongoDB 连接失败:', error)
    throw error
  }
}

/**
 * 获取数据库实例
 */
async function getDb() {
  if (!db) {
    await connect()
  }
  return db
}

/**
 * 获取集合（Collection）
 * @param {string} collectionName - 集合名称
 */
async function getCollection(collectionName) {
  const database = await getDb()
  return database.collection(collectionName)
}

/**
 * 关闭数据库连接
 */
async function close() {
  if (client) {
    await client.close()
    client = null
    db = null
    console.log('MongoDB 连接已关闭')
  }
}

module.exports = {
  connect,
  getDb,
  getCollection,
  close,
}
