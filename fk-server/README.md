# FK Server

基于 Express.js 的后端服务，用于图片识别和管理系统。

## 技术栈

- **框架**: Express.js
- **数据库**: MongoDB (mongodb)
- **文件上传**: Multer
- **日志**: Morgan

## 快速开始

### 安装依赖

```bash
npm install
```

### 配置环境变量

创建 `.env` 文件并配置：

```env
# 服务器配置
SERVER_HOST=127.0.0.1
SERVER_PORT=8000

# MongoDB 数据库配置
MONGODB_URL=mongodb://127.0.0.1:27017
DB_DATABASE=llm_local

# 默认管理员账户（仅在首次初始化时创建）
DEFAULT_USERNAME=1001
DEFAULT_PASSWORD=123456

# 文件上传配置
UPLOAD_DIR=./data/uploads/photos
MEDIA_ROOT=./data/uploads/photos
MEDIA_URL=/media

# 模型路径
MODEL_TARGET_PATH=./models/resnet50_xjr.pth
MODEL_HAT_PATH=./models/resnet50_tj.pth
```

### 初始化数据库

首次使用前，需要初始化数据库（创建索引和默认管理员用户）：

```bash
# 初始化数据库（创建索引和默认用户）
npm run init-db
# 或
npm run migrate
```

这将自动：
- 为所有业务表创建索引（提升查询性能）
- 创建默认管理员用户（用户名：1001，密码：123456）
- 验证数据库结构

**注意**：MongoDB 会在首次插入数据时自动创建数据库和集合，但索引需要手动创建。

### 从 MySQL 迁移数据

如果你有现有的 MySQL 数据库需要迁移到 MongoDB：

```bash
# 1. 确保 MySQL 和 MongoDB 都在运行
# 2. 配置 .env 文件中的 MySQL 连接信息
# 3. 运行数据迁移脚本
npm run migrate-data
```

迁移脚本会：
- 迁移所有业务表的数据（共 13 个表）
- 自动转换数据类型（日期、ID 等）
- 保留原始 MySQL ID 作为 `_mysql_id` 字段

**注意**：
- 默认情况下，如果 MongoDB 集合已有数据，会跳过迁移
- 使用 `CLEAR_EXISTING=true` 环境变量可以强制清空现有数据后迁移

### 运行应用

```bash
# 开发模式（需要先安装 nodemon）
npm run dev

# 生产模式
npm start
```

## 项目结构

```
src/
├── app.js              # 应用入口
├── routes.js           # 路由定义
├── services/           # 业务逻辑服务
│   ├── authService.js      # 认证服务
│   ├── photoService.js     # 图片服务
│   ├── folderService.js     # 文件夹服务
│   └── statsService.js      # 统计服务
├── utils/              # 工具函数
│   ├── db.js               # 数据库连接工具
│   └── initDb.js           # 数据库初始化工具
├── scripts/            # 脚本文件
│   └── initDb.js           # 数据库初始化脚本
└── stores/             # 状态存储（如需要）
```

## API 接口

### 认证
- `POST /api/login` - 用户登录

### 图片管理
- `GET /api/photos` - 获取图片列表
- `POST /api/photo-detail` - 获取图片详情
- `DELETE /api/photos` - 删除图片
- `GET /api/folder-photos` - 获取文件夹下的图片列表

### 文件夹管理
- `GET /api/folders` - 获取文件夹列表
- `DELETE /api/folders` - 删除文件夹

### 统计
- `GET /api/photo-upload/stats` - 获取上传统计
- `GET /api/photo-upload/weekly-stats` - 获取近一周统计

### 健康检查
- `GET /health` - 健康检查

## 数据库说明

### MongoDB 集合结构

#### 核心业务表

- **userinfo**: 用户信息集合
  - `username`: 用户名（唯一索引）
  - `password`: MD5 加密的密码
  - `token`: 登录令牌
  - `is_super`: 是否超级管理员

- **folder**: 文件夹集合
  - `name`: 文件夹名称（唯一索引）
  - `created_at`: 创建时间

- **person**: 人员/图片集合
  - `uuid`: 唯一标识符（唯一索引）
  - `name`: 姓名
  - `id_card_number`: 身份证号（索引）
  - `gender`: 性别
  - `photo`: 图片路径
  - `address`: 地址
  - `is_target`: 是否目标人员（0/1）
  - `has_hat`: 是否戴头巾（0/1）
  - `folder_id`: 所属文件夹ID（索引）
  - `detect_time`: 检测时间（索引）
  - `created_at`: 创建时间（索引）

#### 其他业务表

以下表已创建索引，但当前代码中未使用（保留用于未来扩展）：

- **conversation**: 对话记录
- **crimekeyword**: 犯罪关键词
- **crimetype**: 犯罪类型
- **fileuploadrecord**: 文件上传记录
- **judgmentrecord**: 判决记录
- **message**: 消息
- **testmessagerecord**: 测试消息记录
- **uploadinfo**: 上传信息
- **userpair**: 用户配对
- **wxuser**: 微信用户

### 数据库迁移

#### 初始化（创建索引）

```bash
npm run init-db
```

#### 从 MySQL 迁移数据

```bash
# 迁移所有表的数据
npm run migrate-data

# 强制清空现有数据后迁移
CLEAR_EXISTING=true npm run migrate-data
```

迁移脚本支持的表：
- ✅ LLM_api_userinfo → userinfo
- ✅ LLM_api_folder → folder
- ✅ LLM_api_person → person
- ✅ LLM_api_conversation → conversation
- ✅ LLM_api_crimekeyword → crimekeyword
- ✅ LLM_api_crimetype → crimetype
- ✅ LLM_api_fileuploadrecord → fileuploadrecord
- ✅ LLM_api_judgmentrecord → judgmentrecord
- ✅ LLM_api_message → message
- ✅ LLM_api_testmessagerecord → testmessagerecord
- ✅ LLM_api_uploadinfo → uploadinfo
- ✅ LLM_api_userpair → userpair
- ✅ LLM_api_wxuser → wxuser

