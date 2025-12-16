/**
 * 认证服务
 * 处理用户登录、token 验证等
 */

const crypto = require('crypto')
const { getCollection } = require('../utils/db')
const { ObjectId } = require('mongodb')

/**
 * 用户登录
 * @param {string} username - 用户名
 * @param {string} password - 密码
 * @returns {Promise<Object>} 登录结果
 */
async function login(username, password) {
  // MD5 加密密码
  const passwordMd5 = crypto.createHash('md5').update(password).digest('hex')

  // 查询用户
  const userCollection = await getCollection('userinfo')
  const user = await userCollection.findOne({ username })

  if (!user) {
    throw new Error('用户不存在')
  }

  if (user.password !== passwordMd5) {
    throw new Error('密码错误')
  }

  // 生成 token
  const token = crypto.randomBytes(16).toString('hex')
  
  // 更新 token
  await userCollection.updateOne(
    { _id: user._id },
    { 
      $set: { 
        token,
        updated_at: new Date()
      } 
    }
  )

  return {
    status: true,
    msg: '登录成功',
    data: {
      username: user.username,
      token: token,
      is_super: user.is_super,
    },
  }
}

/**
 * 用户注册
 * @param {string} username - 用户名
 * @param {string} password - 密码
 * @returns {Promise<Object>} 注册结果
 */
async function register(username, password) {
  // 验证输入
  if (!username || !password) {
    throw new Error('用户名和密码不能为空')
  }
  
  if (username.length < 3) {
    throw new Error('用户名至少3个字符')
  }
  
  if (password.length < 6) {
    throw new Error('密码至少6个字符')
  }
  
  // MD5 加密密码
  const passwordMd5 = crypto.createHash('md5').update(password).digest('hex')
  
  // 检查用户名是否已存在
  const userCollection = await getCollection('userinfo')
  const existing = await userCollection.findOne({ username })
  
  if (existing) {
    throw new Error('用户名已存在')
  }
  
  // 创建新用户
  await userCollection.insertOne({
    username,
    password: passwordMd5,
    token: null,
    is_super: 0,  // 默认普通用户
    created_at: new Date(),
    updated_at: new Date(),
  })
  
  return {
    status: true,
    msg: '注册成功',
  }
}

/**
 * 修改密码
 * @param {string} username - 用户名
 * @param {string} oldPassword - 旧密码
 * @param {string} newPassword - 新密码
 * @returns {Promise<Object>} 修改结果
 */
async function changePassword(username, oldPassword, newPassword) {
  // 验证输入
  if (!username || !oldPassword || !newPassword) {
    throw new Error('用户名、旧密码和新密码不能为空')
  }
  
  if (newPassword.length < 6) {
    throw new Error('新密码至少6个字符')
  }
  
  if (oldPassword === newPassword) {
    throw new Error('新密码不能与旧密码相同')
  }
  
  // MD5 加密旧密码
  const oldPasswordMd5 = crypto.createHash('md5').update(oldPassword).digest('hex')
  
  // 查询用户并验证旧密码
  const userCollection = await getCollection('userinfo')
  const user = await userCollection.findOne({ username })
  
  if (!user) {
    throw new Error('用户不存在')
  }
  
  if (user.password !== oldPasswordMd5) {
    throw new Error('旧密码错误')
  }
  
  // MD5 加密新密码
  const newPasswordMd5 = crypto.createHash('md5').update(newPassword).digest('hex')
  
  // 更新密码
  await userCollection.updateOne(
    { _id: user._id },
    {
      $set: {
        password: newPasswordMd5,
        updated_at: new Date()
      }
    }
  )
  
  return {
    status: true,
    msg: '密码修改成功',
  }
}

/**
 * 获取用户信息
 * @param {string} username - 用户名
 * @returns {Promise<Object>} 用户信息
 */
async function getUserInfo(username) {
  const userCollection = await getCollection('userinfo')
  const user = await userCollection.findOne({ username })
  
  if (!user) {
    throw new Error('用户不存在')
  }
  
  return {
    status: true,
    data: {
      username: user.username,
      is_super: user.is_super,
      created_at: user.created_at,
    },
  }
}

/**
 * 验证 token
 * @param {string} token - token
 * @returns {Promise<Object|null>} 用户信息或 null
 */
async function validateToken(token) {
  const userCollection = await getCollection('userinfo')
  const user = await userCollection.findOne({ token })
  
  return user
}

module.exports = {
  login,
  register,
  changePassword,
  getUserInfo,
  validateToken,
}
