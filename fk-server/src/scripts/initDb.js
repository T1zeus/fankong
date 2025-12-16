/**
 * 数据库初始化脚本
 * 使用方法: npm run init-db 或 npm run migrate
 */

require('dotenv').config()
const { initDatabase } = require('../utils/initDb')
const { close } = require('../utils/db')

async function main() {
  try {
    await initDatabase()
    await close()
    process.exit(0)
  } catch (error) {
    console.error('初始化失败:', error)
    await close().catch(() => {})
    process.exit(1)
  }
}

main()

