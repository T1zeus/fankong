/**
 * MongoDB 数据库初始化脚本
 * 类似 Django 的 migrate，用于创建索引和初始数据
 */

const { getDb, getCollection } = require('./db')
const crypto = require('crypto')

/**
 * 创建所有索引
 */
async function createIndexes() {
  const db = await getDb()
  
  console.log('📊 开始创建索引...')
  
  try {
    // ==================== 核心业务表 ====================
    
    // 用户信息集合索引
    const userCollection = db.collection('userinfo')
    await userCollection.createIndex({ username: 1 }, { unique: true, name: 'idx_username' })
    await userCollection.createIndex({ token: 1 }, { name: 'idx_token' })
    console.log('  ✅ userinfo 索引创建完成')
    
    // 文件夹集合索引
    const folderCollection = db.collection('folder')
    await folderCollection.createIndex({ name: 1 }, { unique: true, name: 'idx_folder_name' })
    await folderCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    console.log('  ✅ folder 索引创建完成')
    
    // 人员/图片集合索引
    const personCollection = db.collection('person')
    await personCollection.createIndex({ uuid: 1 }, { unique: true, name: 'idx_uuid' })
    await personCollection.createIndex({ folder_id: 1 }, { name: 'idx_folder_id' })
    await personCollection.createIndex({ detect_time: -1 }, { name: 'idx_detect_time' })
    await personCollection.createIndex({ is_target: 1, has_hat: 1 }, { name: 'idx_target_hat' })
    await personCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await personCollection.createIndex({ id_card_number: 1 }, { name: 'idx_id_card' })
    console.log('  ✅ person 索引创建完成')
    
    // ==================== 其他业务表 ====================
    
    // 对话记录集合索引
    const conversationCollection = db.collection('conversation')
    await conversationCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await conversationCollection.createIndex({ user_id: 1 }, { name: 'idx_user_id' })
    console.log('  ✅ conversation 索引创建完成')
    
    // 犯罪关键词集合索引
    const crimeKeywordCollection = db.collection('crimekeyword')
    await crimeKeywordCollection.createIndex({ keyword: 1 }, { name: 'idx_keyword' })
    await crimeKeywordCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    console.log('  ✅ crimekeyword 索引创建完成')
    
    // 犯罪类型集合索引
    const crimeTypeCollection = db.collection('crimetype')
    await crimeTypeCollection.createIndex({ name: 1 }, { unique: true, name: 'idx_name' })
    await crimeTypeCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    console.log('  ✅ crimetype 索引创建完成')
    
    // 文件上传记录集合索引
    const fileUploadRecordCollection = db.collection('fileuploadrecord')
    await fileUploadRecordCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await fileUploadRecordCollection.createIndex({ user_id: 1 }, { name: 'idx_user_id' })
    console.log('  ✅ fileuploadrecord 索引创建完成')
    
    // 判决记录集合索引
    const judgmentRecordCollection = db.collection('judgmentrecord')
    await judgmentRecordCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await judgmentRecordCollection.createIndex({ user_id: 1 }, { name: 'idx_user_id' })
    console.log('  ✅ judgmentrecord 索引创建完成')
    
    // 消息集合索引
    const messageCollection = db.collection('message')
    await messageCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await messageCollection.createIndex({ conversation_id: 1 }, { name: 'idx_conversation_id' })
    console.log('  ✅ message 索引创建完成')
    
    // 测试消息记录集合索引
    const testMessageRecordCollection = db.collection('testmessagerecord')
    await testMessageRecordCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await testMessageRecordCollection.createIndex({ user_id: 1 }, { name: 'idx_user_id' })
    console.log('  ✅ testmessagerecord 索引创建完成')
    
    // 上传信息集合索引
    const uploadInfoCollection = db.collection('uploadinfo')
    await uploadInfoCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    console.log('  ✅ uploadinfo 索引创建完成')
    
    // 用户配对集合索引
    const userPairCollection = db.collection('userpair')
    await userPairCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    await userPairCollection.createIndex({ user1_id: 1, user2_id: 1 }, { name: 'idx_users' })
    console.log('  ✅ userpair 索引创建完成')
    
    // 微信用户集合索引
    const wxUserCollection = db.collection('wxuser')
    await wxUserCollection.createIndex({ openid: 1 }, { unique: true, name: 'idx_openid' })
    await wxUserCollection.createIndex({ created_at: -1 }, { name: 'idx_created_at' })
    console.log('  ✅ wxuser 索引创建完成')
    
    console.log('✅ 所有索引创建完成\n')
  } catch (error) {
    // 如果索引已存在，忽略错误
    if (error.code === 85 || error.codeName === 'IndexOptionsConflict') {
      console.log('  ℹ️  部分索引已存在，跳过')
    } else {
      console.error('  ❌ 创建索引失败:', error.message)
      throw error
    }
  }
}

/**
 * 创建初始管理员用户
 */
async function createDefaultUser() {
  const userCollection = await getCollection('userinfo')
  
  // 检查是否已有用户
  const existingUser = await userCollection.findOne({})
  if (existingUser) {
    console.log('ℹ️  数据库中已存在用户，跳过创建默认用户')
    return
  }
  
  console.log('👤 创建默认管理员用户...')
  
  // 默认用户名和密码（使用数字）
  const defaultUsername = process.env.DEFAULT_USERNAME || '1001'
  const defaultPassword = process.env.DEFAULT_PASSWORD || '123456'
  const passwordMd5 = crypto.createHash('md5').update(defaultPassword).digest('hex')
  
  await userCollection.insertOne({
    username: defaultUsername,
    password: passwordMd5,
    token: null,
    is_super: 1,
    created_at: new Date(),
    updated_at: new Date(),
  })
  
  console.log(`  ✅ 默认管理员用户创建成功`)
  console.log(`     用户名: ${defaultUsername}`)
  console.log(`     密码: ${defaultPassword}`)
  console.log(`     ⚠️  请登录后立即修改密码！\n`)
}

/**
 * 验证数据库结构
 */
async function validateDatabase() {
  const db = await getDb()
  
  console.log('🔍 验证数据库结构...')
  
  // 所有业务集合列表
  const collections = [
    // 核心业务表
    'userinfo',
    'folder',
    'person',
    // 其他业务表
    'conversation',
    'crimekeyword',
    'crimetype',
    'fileuploadrecord',
    'judgmentrecord',
    'message',
    'testmessagerecord',
    'uploadinfo',
    'userpair',
    'wxuser',
  ]
  
  const existingCollections = await db.listCollections().toArray()
  const existingNames = existingCollections.map(c => c.name)
  
  console.log('\n核心业务表:')
  const coreCollections = ['userinfo', 'folder', 'person']
  for (const collectionName of coreCollections) {
    if (existingNames.includes(collectionName)) {
      const count = await db.collection(collectionName).countDocuments()
      console.log(`  ✅ ${collectionName}: ${count} 条记录`)
    } else {
      console.log(`  ⚠️  ${collectionName}: 集合不存在（将在首次使用时自动创建）`)
    }
  }
  
  console.log('\n其他业务表:')
  const otherCollections = collections.filter(c => !coreCollections.includes(c))
  for (const collectionName of otherCollections) {
    if (existingNames.includes(collectionName)) {
      const count = await db.collection(collectionName).countDocuments()
      console.log(`  ✅ ${collectionName}: ${count} 条记录`)
    } else {
      console.log(`  ⚠️  ${collectionName}: 集合不存在（将在首次使用时自动创建）`)
    }
  }
  
  console.log('')
}

/**
 * 初始化数据库（主函数）
 */
async function initDatabase() {
  console.log('='.repeat(60))
  console.log('MongoDB 数据库初始化')
  console.log('='.repeat(60))
  console.log('')
  
  try {
    // 1. 验证连接
    const db = await getDb()
    await db.admin().ping()
    console.log('✅ 数据库连接成功\n')
    
    // 2. 创建索引
    await createIndexes()
    
    // 3. 创建默认用户
    await createDefaultUser()
    
    // 4. 验证结构
    await validateDatabase()
    
    console.log('='.repeat(60))
    console.log('✅ 数据库初始化完成！')
    console.log('='.repeat(60))
    
  } catch (error) {
    console.error('\n❌ 数据库初始化失败:', error.message)
    throw error
  }
}

module.exports = {
  initDatabase,
  createIndexes,
  createDefaultUser,
  validateDatabase,
}

