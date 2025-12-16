# MySQL 到 MongoDB 迁移完成报告

## ✅ 已完成的步骤

### 1. ✅ 安装 MongoDB 依赖
- 已在 `package.json` 中添加 `mongodb` 依赖

### 2. ✅ 创建 MongoDB 连接文件
- `src/utils/db.js` - 已替换为 MongoDB 版本
  - 提供 `getDb()` - 获取数据库实例
  - 提供 `getCollection()` - 获取集合
  - 提供 `connect()` - 连接数据库
  - 提供 `close()` - 关闭连接

### 3. ✅ 修改所有服务文件

#### authService.js
- ✅ 使用 `getCollection('userinfo')` 替代 MySQL 查询
- ✅ `login()` - 使用 `findOne()` 和 `updateOne()`
- ✅ `validateToken()` - 使用 `findOne()`

#### photoService.js
- ✅ 使用 `getCollection('person')` 替代 MySQL 查询
- ✅ `getPhotos()` - 使用 `find()`、`countDocuments()`、`sort()`、`skip()`、`limit()`
- ✅ `getPhotoDetail()` - 支持 MongoDB `_id` 和 `uuid` 查询
- ✅ `deletePhoto()` - 使用 `deleteOne()`
- ✅ `getPhotosByFolder()` - 使用 MongoDB 查询和聚合

#### folderService.js
- ✅ 使用 `getCollection('folder')` 替代 MySQL 查询
- ✅ `checkFolderExists()` - 使用 `findOne()`
- ✅ `getFolders()` - 使用 `find()`、`countDocuments()`、`sort()`、`skip()`、`limit()`
- ✅ `createFolderIfNotExists()` - 使用 `insertOne()`，返回 MongoDB ObjectId 字符串
- ✅ `deleteFolder()` - 使用 `deleteMany()` 和 `deleteOne()`

#### statsService.js
- ✅ 使用 `getCollection('person')` 替代 MySQL 查询
- ✅ `getUploadStats()` - 使用 `countDocuments()` 和 `Promise.all()`
- ✅ `getWeeklyStats()` - 使用 MongoDB 聚合管道（`aggregate()`）

### 4. ✅ 修改 routes.js
- ✅ 移除 `query` 导入，改为 `getCollection`
- ✅ 图片上传逻辑改为使用 MongoDB `insertOne()`
- ✅ 添加重复检查逻辑（基于 `uuid` 和 `id_card_number`）

### 5. ✅ 修改 app.js
- ✅ 健康检查改为使用 MongoDB `ping()`

### 6. ✅ 创建数据库初始化脚本
- ✅ `src/utils/initDb.js` - 数据库初始化工具
- ✅ `src/scripts/initDb.js` - 可执行的初始化脚本
- ✅ 支持所有 13 个业务表的索引创建

### 7. ✅ 创建数据迁移脚本
- ✅ `src/scripts/migrateFromMySQL.js` - MySQL 到 MongoDB 数据迁移脚本
- ✅ 支持所有 13 个业务表的数据迁移

## 📋 后续步骤

### 步骤 1: 配置环境变量

在 `.env` 文件中添加 MongoDB 配置：

```env
# MongoDB 配置
MONGODB_URL=mongodb://127.0.0.1:27017
DB_DATABASE=llm_local

# 默认管理员账户（仅在首次初始化时创建）
DEFAULT_USERNAME=1001
DEFAULT_PASSWORD=123456

# 如果要从 MySQL 迁移数据，需要配置 MySQL 连接信息
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=123456
```

### 步骤 2: 初始化 MongoDB 数据库

```bash
cd fk-server
npm run init-db
```

这将：
- 创建所有集合的索引
- 创建默认管理员用户（用户名：1001，密码：123456）

### 步骤 3: 迁移数据（如果需要）

如果你有现有的 MySQL 数据需要迁移：

```bash
# 迁移所有表的数据
npm run migrate-data

# 如果需要强制清空现有数据后迁移
CLEAR_EXISTING=true npm run migrate-data
```

### 步骤 4: 启动服务器

```bash
npm run dev
```

### 步骤 5: 测试 API

测试各个 API 接口是否正常工作：
- 登录接口：`POST /api/login`
- 获取图片列表：`GET /api/photos`
- 上传图片：`POST /api/photo-upload`
- 获取统计：`GET /api/photo-upload/stats`

## 🔄 主要变化

### ID 字段变化
- **MySQL**: 使用自增整数 `id`
- **MongoDB**: 使用 `_id` (ObjectId) 或 `uuid` 字符串
- 所有返回的 ID 都转换为字符串格式

### 查询方式变化
- **MySQL**: SQL 查询语句
- **MongoDB**: 使用 MongoDB 查询对象和聚合管道

### 数据类型变化
- **日期字段**: MySQL 的 `DATETIME` → MongoDB 的 `Date` 对象
- **布尔值**: MySQL 的 `0/1` → MongoDB 保持 `0/1`（或可改为 `true/false`）

### 分页方式变化
- **MySQL**: `LIMIT` 和 `OFFSET`（不支持参数绑定）
- **MongoDB**: `skip()` 和 `limit()`（支持链式调用）

## ⚠️ 注意事项

1. **ID 兼容性**: 
   - 代码中同时支持 MongoDB `_id` 和 `uuid` 查询
   - 如果从 MySQL 迁移，原始 `id` 会保存在 `_mysql_id` 字段中

2. **文件夹 ID**:
   - `folder_id` 现在存储为 MongoDB ObjectId 的字符串形式
   - `createFolderIfNotExists()` 返回字符串 ID

3. **日期处理**:
   - MongoDB 使用 JavaScript `Date` 对象
   - 查询时使用 `new Date()` 创建日期范围

4. **索引**:
   - 所有索引已在 `initDb.js` 中定义
   - 运行 `npm run init-db` 会自动创建

5. **数据迁移**:
   - 迁移脚本会保留原始 MySQL ID 作为 `_mysql_id`
   - 默认不会覆盖现有数据（使用 `CLEAR_EXISTING=true` 强制清空）

## 🎉 迁移完成！

所有代码已从 MySQL 迁移到 MongoDB。现在可以：
1. 运行 `npm run init-db` 初始化数据库
2. 运行 `npm run migrate-data` 迁移现有数据（如果需要）
3. 启动服务器测试功能

