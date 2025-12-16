# 离线部署操作手册（基于 `e:\deploy` 目录）

本手册适用于在**完全离线**环境中，将 `fankong` 项目部署到一台全新服务器。下文默认服务器操作系统为 Linux（示例命令以 CentOS/RHEL 为例），并且已经具备 `root` 权限。

> **注意**：如果服务器上已经部署了 `yellow` 项目，由于环境已具备（Node.js、Nginx、MongoDB、PM2），可以直接跳到第 4 节"项目部署"部分。

---

## 1. 部署包总览

`e:\deploy` 目录包含以下文件，请全部上传到服务器（建议上传到 `/root/deploy`）：

| 文件/目录 | 说明 |
| --- | --- |
| `mongo-7.0-arm64.tar` | MongoDB 7.0（arm64）离线镜像 |
| `node-v20.19.5-linux-arm64.tar.xz` | Node.js 20.19.5（arm64）离线二进制包 |
| `nginx-1.24.0.tar.gz` | Nginx 1.24.0 源码包 |
| `nginx.service` | Nginx 的 systemd 启动文件模板 |
| `fankong.conf` | Nginx 站点配置（监听 8080 端口） |
| `fankong/` | 项目压缩包及资源目录 |
| ├─ `fk-front.zip` | 前端构建产物与依赖包 |
| ├─ `fk-server.zip` | 后端代码、依赖及 `.env` 配置 |
| ├─ `fk-server/venv/` | Python 虚拟环境（**Linux 版本**，包含 PyTorch 等依赖）<br>⚠️ **注意**：Windows 的 venv（包含 Scripts/ 目录）不能直接在 Linux 使用<br>**离线部署**：如果部署机无网络，需要在部署包中包含 Linux 版本的 venv 或离线安装包 |
| ├─ `fk-server/python-packages/` | Python 离线安装包（wheel 文件，可选）<br>用于在无网络环境下安装依赖 |
| ├─ `fk-server/models/` | AI 模型文件目录 |
| │  ├─ `resnet50_xjr.pth` | 目标人员检测模型 |
| │  └─ `resnet50_tj.pth` | 头巾检测模型 |
| └─ `fk-front/dist/` | 已解压的前端静态文件（与 zip 内容一致，可用于校验） |

> **提示**：如果服务器磁盘空间紧张，可在上传完成并部署后删除 `/root/deploy` 目录。

---

## 2. 部署前置条件

1. **操作系统**：Linux（arm64 架构），已安装 `tar`、`xz`、`unzip` 等常用工具。
2. **Docker**：服务器已安装 Docker 并可运行（用于启动 MongoDB）。
3. **Python**：Python 3.8+（如果使用项目自带的 venv，可跳过此要求）。
4. **开放端口**：
   - 8080：Nginx 对外服务端口（可根据需要调整）
   - 8001：后端服务（只需本机访问）
   - 27017：MongoDB（仅绑定 `127.0.0.1`）
5. **网络**：外网不可用，所有依赖均使用离线包。

---

## 3. 一次性环境准备

> **如果服务器已部署 yellow 项目，可跳过本节，直接进入第 4 节。**

### 3.1 创建部署目录

```bash
sudo mkdir -p /opt
sudo mv /root/deploy /opt/deploy        # 或者保持在 /root/deploy，下文注意路径即可
cd /opt/deploy
```

> 如果希望保持在 `/root/deploy`，后续命令中的路径请相应调整。

### 3.2 安装 Node.js（arm64）

```bash
cd /opt/deploy
tar -xf node-v20.19.5-linux-arm64.tar.xz
sudo mv node-v20.19.5-linux-arm64 /opt/nodejs

# 临时生效
export PATH=/opt/nodejs/bin:$PATH

# 永久生效（可选，写入 /etc/profile.d/node.sh）
echo 'export PATH=/opt/nodejs/bin:$PATH' | sudo tee /etc/profile.d/node.sh
sudo chmod +x /etc/profile.d/node.sh
```

> 验证：`node -v`、`npm -v` 均能输出版本信息。

### 3.3 编译安装 Nginx 1.24.0

```bash
cd /opt/deploy
tar -xzf nginx-1.24.0.tar.gz
cd nginx-1.24.0

./configure --prefix=/usr/local/nginx
make
sudo make install
```

安装完成后，放置 systemd 服务文件并启用：

```bash
sudo cp /opt/deploy/nginx.service /etc/systemd/system/nginx.service
sudo systemctl daemon-reload
sudo systemctl enable nginx
```

### 3.4 确保 Docker 服务开机自启

```bash
# 确保 Docker 服务开机自启
sudo systemctl enable docker
sudo systemctl start docker
```

### 3.5 加载 MongoDB Docker 镜像并启动

```bash
cd /opt/deploy
sudo docker load -i mongo-7.0-arm64.tar

sudo docker run -d \
  --name mongodb \
  --restart=always \
  -p 127.0.0.1:27017:27017 \
  -v /var/lib/mongodb:/data/db \
  -v /var/log/mongodb:/var/log/mongodb \
  mongo:7.0
```

> 验证：`docker ps | grep mongodb` 应显示 `Up` 状态；`docker exec -it mongodb mongosh --eval "db.runCommand({ ping: 1 })"` 应返回 `{ ok: 1 }`。
> 
> **开机自启说明**：`--restart=always` 确保容器在 Docker 服务启动后自动启动。

---

## 4. 项目部署

### 4.1 解压项目

```bash
cd /opt
sudo mkdir -p /opt/fankong

# 解压后端
cd /opt/fankong
unzip /opt/fankong/fk-server.zip -d .
# 解压完成后应得到 /opt/fankong/fk-server 目录

# 解压前端
unzip /opt/fankong/fk-front.zip -d .
# 确认 /opt/fankong/fk-front/dist 存在（或直接复制 /opt/deploy/fankong/fk-front/dist 覆盖）

# 确保模型文件存在
# 如果 models 目录不在 zip 中，需要手动复制
sudo cp -r /opt/fankong/fk-server/models /opt/fankong/fk-server/

# 确保 Python venv 存在（重要：离线环境必须使用预构建的 Linux venv）
# ⚠️ 注意：Windows 的 venv（包含 Scripts/ 目录）不能直接在 Linux 使用
# ⚠️ 离线部署：部署机无网络，无法在线安装依赖，必须使用预构建的 Linux venv

# 检查是否已有 Linux venv
if [ -f "/opt/fankong/fk-server/venv/bin/python" ]; then
  echo "✅ 检测到 Linux venv"
  /opt/fankong/fk-server/venv/bin/python --version
  /opt/fankong/fk-server/venv/bin/python -c "import torch; print('PyTorch 版本:', torch.__version__)" 2>/dev/null || echo "⚠️  PyTorch 未安装"
else
  echo "❌ 未找到 Linux venv"
  echo ""
  echo "⚠️  离线部署说明："
  echo "   部署机无网络，无法在线安装 Python 依赖"
  echo "   必须在部署包中预先包含 Linux 版本的 venv"
  echo ""
  echo "   解决方案："
  echo "   1. 在有网络的 Linux 机器上创建 venv："
  echo "      python3 -m venv venv"
  echo "      venv/bin/pip install torch torchvision pillow numpy"
  echo "   2. 将整个 venv 目录打包到部署包中"
  echo "   3. 确保 venv 目录在 fk-server.zip 中，或单独复制到部署机"
  echo ""
  echo "   如果部署包中有离线安装包（python-packages/），可以使用："
  if [ -d "/opt/fankong/fk-server/python-packages" ]; then
    echo "   检测到离线安装包，正在创建 venv 并离线安装..."
    cd /opt/fankong/fk-server
    python3 -m venv venv
    venv/bin/pip install --upgrade pip --no-index --find-links=python-packages
    if [ -f "requirements.txt" ]; then
      venv/bin/pip install --no-index --find-links=python-packages -r requirements.txt
    else
      venv/bin/pip install --no-index --find-links=python-packages torch torchvision pillow numpy
    fi
    echo "✅ venv 创建完成（使用离线安装包）"
  else
    echo "   ❌ 未找到离线安装包目录 python-packages/"
    echo "   请检查部署包，确保包含 Linux venv 或离线安装包"
    exit 1
  fi
fi

# 验证 venv 是否可用
if [ -f "/opt/fankong/fk-server/venv/bin/python" ]; then
  echo "✅ venv 验证成功"
  /opt/fankong/fk-server/venv/bin/python --version
  /opt/fankong/fk-server/venv/bin/python -c "import torch; print('PyTorch 版本:', torch.__version__)" || echo "⚠️  PyTorch 未安装，请检查依赖安装"
else
  echo "❌ venv 验证失败，无法继续部署"
  exit 1
fi
```

确保目录结构如下：

```
/opt/fankong/
├── fk-server/
│   ├── src/
│   ├── node_modules/
│   ├── models/
│   │   ├── resnet50_xjr.pth
│   │   └── resnet50_tj.pth
│   ├── scripts/
│   │   └── inference.py
│   ├── venv/          # Python 虚拟环境（可选）
│   ├── package.json
│   ├── package-lock.json
│   └── .env
└── fk-front/
    └── dist/
        ├── index.html
        └── assets/
```

### 4.2 权限修正

```bash
sudo chown -R root:root /opt/fankong
sudo chmod -R 755 /opt/fankong

# 确保 Python 脚本可执行
sudo chmod +x /opt/fankong/fk-server/scripts/inference.py
```

### 4.3 配置 .env 文件

创建或编辑 `/opt/fankong/fk-server/.env` 文件：

```env
# MongoDB 配置
MONGODB_URL=mongodb://127.0.0.1:27017
DB_DATABASE=fankong_db

# 服务器配置
NODE_ENV=production
SERVER_HOST=127.0.0.1
SERVER_PORT=8001

# 文件上传配置
UPLOAD_DIR=./data/uploads/photos
MEDIA_ROOT=./data/uploads/photos
MEDIA_URL=/media

# 模型路径
MODEL_TARGET_PATH=./models/resnet50_xjr.pth
MODEL_HAT_PATH=./models/resnet50_tj.pth

# Python 配置
# 重要：部署时应使用 venv 中的 Python（Linux 版本，包含 PyTorch 等依赖）
# Linux 下 venv 的 Python 路径是 venv/bin/python（不是 Windows 的 venv/Scripts/python.exe）
PYTHON_CMD=/opt/fankong/fk-server/venv/bin/python
# 如果 venv 不存在，可以使用系统 Python（需要确保已安装 PyTorch）：
# PYTHON_CMD=python3

INFERENCE_SCRIPT=./scripts/inference.py
```

### 4.4 初始化数据库

```bash
cd /opt/fankong/fk-server
node src/scripts/initDb.js
```

> 验证：`docker exec -it mongodb mongosh --eval "use llm_local; show collections;"` 应显示 `userinfo`、`folder`、`person` 等集合。

### 4.5 配置 Nginx

1. 复制站点配置：

   ```bash
   sudo cp /opt/fankong/fankong.conf /usr/local/nginx/conf/fankong.conf
   ```

2. 确认 `fankong.conf` 中 `root /opt/fankong/fk-front/dist;`，监听端口为 `8080`。

3. 编辑 `/usr/local/nginx/conf/nginx.conf`，在 `http { ... }` 块末尾加入：

   ```nginx
   include /usr/local/nginx/conf/fankong.conf;
   ```

4. 测试并重载：

   ```bash
   sudo /usr/local/nginx/sbin/nginx -t
   sudo systemctl restart nginx
   ```

> 如需修改端口，调整 `fankong.conf` 中的 `listen` 值，同时更新防火墙策略。

**fankong.conf 示例配置**：

```nginx
server {
    listen 8080;
    server_name _;
    
    root /opt/fankong/fk-front/dist;
    index index.html;
    
    # 前端路由
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # API 代理
    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # 静态文件（图片）
    location /media {
        alias /opt/fankong/fk-server/data/uploads/photos;
    }
}
```

### 4.6 启动后端服务（PM2）

```bash
cd /opt/fankong/fk-server

# 赋予 PM2 可执行权限（首次部署需要）
chmod +x node_modules/.bin/pm2 node_modules/.bin/pm2-runtime

# 启动服务
# 注意：进程名使用 fk-server，与目录名保持一致
./node_modules/.bin/pm2 start src/app.js \
  --name fk-server \
  --node-args="--require dotenv/config"

# 持久化 PM2 进程列表
./node_modules/.bin/pm2 save

# 配置 systemd 开机自启（只需执行一次）
./node_modules/.bin/pm2 startup
# 输出会提示执行类似以下命令，请按提示执行：
# sudo systemctl enable pm2-root
# 执行后，PM2 会在系统启动时自动恢复所有保存的进程
```

> 验证：`./node_modules/.bin/pm2 status` 应显示 `fk-server` 为 `online`；`curl http://127.0.0.1:8001/health` 应返回 `{"ok":true}`。
> 
> **开机自启说明**：执行 `pm2 startup` 后，PM2 会创建 systemd 服务，系统启动时会自动恢复所有保存的进程。

**重启服务说明**（修改代码后需要重启）：

```bash
cd /opt/fankong/fk-server

# ⚠️ 重要：必须使用 ./node_modules/.bin/pm2，不能直接使用 pm2 命令
# ⚠️ 重要：进程名是 fk-server（与目录名一致）

# 查看当前状态
./node_modules/.bin/pm2 status

# 重启后端服务
./node_modules/.bin/pm2 restart fk-server

# 查看日志确认重启成功
./node_modules/.bin/pm2 logs fk-server --lines 50
```

**重启前端**（如果修改了前端代码，需要重新构建并重启 Nginx）：

```bash
# 1. 重新构建前端（如果有构建工具）
# cd /opt/fankong/fk-front
# npm run build  # 或使用其他构建命令

# 2. 如果前端文件已更新，重启 Nginx 使配置生效
sudo systemctl restart nginx

# 3. 查看 Nginx 日志确认
sudo tail -f /usr/local/nginx/logs/error.log
```

### 4.7 防火墙放行（如适用）

```bash
sudo firewall-cmd --permanent --add-port=8080/tcp
sudo firewall-cmd --reload
```

---

## 5. 验证与联调

1. **后端健康检查**
   ```bash
   curl http://127.0.0.1:8001/health
   curl http://127.0.0.1:8001/api/folders
   ```

2. **Nginx 代理检查**
   ```bash
   curl http://127.0.0.1:8080/health
   curl http://127.0.0.1:8080/api/folders
   ```

3. **浏览器访问**
   - 访问 `http://<服务器IP>:8080/`
   - 页面应正常显示，没有 `500` 或空白。

4. **MongoDB 验证**
   ```bash
   docker exec -it mongodb mongosh --eval "use fankong_db; show collections;"
   ```

5. **Python 推理脚本验证**
   
   首先检查 Python 环境配置：
   ```bash
   cd /opt/fankong/fk-server
   
   # 方式一：检查 venv 是否存在
   ls -la venv/bin/python 2>/dev/null && echo "venv 存在" || echo "venv 不存在，需要复制或创建"
   
   # 方式二：如果 venv 存在，使用 venv 中的 Python（推荐）
   if [ -f "venv/bin/python" ]; then
     venv/bin/python scripts/inference.py --help
   else
     echo "venv 不存在，请检查部署包中是否包含 venv 目录"
   fi
   
   # 方式三：如果系统 Python 已安装 PyTorch（不推荐，建议使用 venv）
   # python scripts/inference.py --help
   ```
   
   **常见问题**：
   - 如果 `venv/bin/python` 不存在：检查部署包中是否包含 `venv` 目录，或参考 4.1 节手动复制
   - 如果报错 `ModuleNotFoundError: No module named 'torch'`：说明当前 Python 环境没有 PyTorch，应使用 venv 中的 Python
   - 如果 venv 存在但无法执行：检查权限 `chmod +x venv/bin/python`

6. **验证开机自启配置**
   ```bash
   # 检查所有服务的开机自启状态
   sudo systemctl is-enabled docker      # 应返回 enabled
   sudo systemctl is-enabled nginx       # 应返回 enabled
   sudo systemctl is-enabled pm2-root     # 应返回 enabled（如果已执行 pm2 startup）
   
   # 检查 Docker 容器重启策略
   docker inspect mongodb | grep -A 5 RestartPolicy
   # 应显示 "RestartPolicy": { "Name": "always" }
   ```

---

## 6. 常用维护命令

### PM2 / 后端
```bash
cd /opt/fankong/fk-server

# ⚠️ 重要：必须使用 ./node_modules/.bin/pm2，不能直接使用 pm2 命令
# ⚠️ 重要：进程名是 fk-server（与目录名一致）

# 查看状态
./node_modules/.bin/pm2 status

# 查看日志
./node_modules/.bin/pm2 logs fk-server --lines 100

# 重启服务（修改代码后使用）
./node_modules/.bin/pm2 restart fk-server

# 停止服务
./node_modules/.bin/pm2 stop fk-server

# 启动服务（如果已停止）
./node_modules/.bin/pm2 start fk-server

# 删除进程（需要重新启动时）
./node_modules/.bin/pm2 delete fk-server
```

### Nginx
```bash
sudo systemctl status nginx
sudo systemctl restart nginx
sudo tail -f /usr/local/nginx/logs/access.log
sudo tail -f /usr/local/nginx/logs/error.log
```

### MongoDB（Docker）
```bash
docker ps | grep mongodb
docker logs --tail 50 mongodb
docker exec -it mongodb mongosh
```

### Python 环境
```bash
cd /opt/fankong/fk-server

# 检查 Python 版本（优先使用 venv）
if [ -f "venv/bin/python" ]; then
  venv/bin/python --version
  # 检查 PyTorch 是否安装
  venv/bin/python -c "import torch; print('PyTorch 版本:', torch.__version__)"
else
  python --version
  python -c "import torch; print('PyTorch 版本:', torch.__version__)" 2>/dev/null || echo "系统 Python 未安装 PyTorch，请使用 venv"
fi

# 测试推理脚本（使用 venv 中的 Python）
if [ -f "venv/bin/python" ]; then
  venv/bin/python scripts/inference.py --image <图片路径> --target-model models/resnet50_xjr.pth --hat-model models/resnet50_tj.pth
else
  echo "错误：venv 不存在，无法执行推理脚本"
fi
```

---

## 7. 常见故障 Checklist

| 现象 | 排查步骤 |
| --- | --- |
| 浏览器 500 或空白 | 查看 `sudo tail -f /usr/local/nginx/logs/error.log`；确认 `dist` 目录权限与路径 |
| API 返回 502/504 | `curl http://127.0.0.1:8001/health` 检查后端；查看 `pm2 logs` |
| MongoDB 连接失败 | `docker ps` 确认容器；检查 `.env` 的 `MONGODB_URL`；查看 `docker logs mongodb` |
| 图片识别失败 | 1. 检查模型文件是否存在：`ls -lh /opt/fankong/fk-server/models/`<br>2. 检查 Python 环境：`python --version`<br>3. 检查推理脚本：`python scripts/inference.py --help`<br>4. 查看后端日志：`./node_modules/.bin/pm2 logs fk-server`<br>5. 检查 `.env` 中的 `PYTHON_CMD`、`MODEL_TARGET_PATH`、`MODEL_HAT_PATH` 配置 |
| 重启后服务未自启 | 检查各服务状态：<br>1. `sudo systemctl is-enabled docker`（应为 enabled）<br>2. `sudo systemctl is-enabled nginx`（应为 enabled）<br>3. `sudo systemctl is-enabled pm2-root`（应为 enabled）<br>4. `docker inspect mongodb | grep RestartPolicy`（应为 always）<br>如未启用，执行：<br>- `sudo systemctl enable docker`<br>- `sudo systemctl enable nginx`<br>- `cd /opt/fankong/fk-server && ./node_modules/.bin/pm2 startup` |
| Python 脚本执行失败 | 1. **检查 venv 是否存在且为 Linux 版本**：<br>   `ls -la /opt/fankong/fk-server/venv/bin/python`<br>   ⚠️ **重要**：如果看到 `venv/Scripts/python.exe`，说明是 Windows venv，不能使用<br>   ⚠️ **离线部署**：部署机无网络，无法在线安装依赖，必须使用预构建的 Linux venv<br>   **解决方案**：在有网络的 Linux 机器上创建 venv 并打包到部署包中<br>2. **检查 Python 版本**（使用 venv）：<br>   `/opt/fankong/fk-server/venv/bin/python --version`（需要 3.8+）<br>3. **检查 PyTorch 是否安装**：<br>   `/opt/fankong/fk-server/venv/bin/python -c "import torch; print(torch.__version__)"`<br>   如果报错 `ModuleNotFoundError`，说明 venv 不完整<br>   **离线环境**：无法在线安装，必须使用预构建的 venv 或离线安装包<br>4. **检查 `.env` 中的 `PYTHON_CMD` 路径**：<br>   应设置为：`PYTHON_CMD=/opt/fankong/fk-server/venv/bin/python`<br>   ⚠️ **注意**：Linux 路径是 `venv/bin/python`，不是 Windows 的 `venv/Scripts/python.exe`<br>5. **检查权限**：<br>   `chmod +x /opt/fankong/fk-server/venv/bin/python` |

---

## 8. 开机自启配置总结

为确保所有服务在服务器重启后自动启动，请确保以下配置：

| 服务 | 开机自启配置 | 验证命令 |
| --- | --- | --- |
| **Docker** | `sudo systemctl enable docker` | `sudo systemctl is-enabled docker` |
| **Nginx** | `sudo systemctl enable nginx` | `sudo systemctl is-enabled nginx` |
| **MongoDB 容器** | `--restart=always`（已在 docker run 中配置） | `docker inspect mongodb \| grep RestartPolicy` |
| **PM2 后端服务** | `./node_modules/.bin/pm2 startup` + `pm2 save` | `sudo systemctl is-enabled pm2-root` |

**完整配置步骤回顾**：
1. Docker：`sudo systemctl enable docker`（3.4 节）
2. Nginx：`sudo systemctl enable nginx`（3.3 节）
3. MongoDB：`--restart=always`（3.5 节）
4. PM2：`pm2 startup` + `pm2 save`（4.6 节）

**验证开机自启**（建议在正式部署前执行一次重启测试）：
```bash
# 重启服务器
sudo reboot

# 重启后验证所有服务是否自动启动
sudo systemctl status docker
sudo systemctl status nginx
sudo systemctl status pm2-root
docker ps | grep mongodb
cd /opt/fankong/fk-server && ./node_modules/.bin/pm2 status
# 应显示 fk-server 进程为 online
```

---

## 9. 部署时间节点建议

1. **T-1（今天）**：离线包核对、上传，提前在测试机复现流程。
2. **T0（正式部署）**：
   - 08:30：按"环境准备"完成 Node/Nginx/Mongo 初始化（如需要）。
   - 09:30：部署 fankong 项目、启动后端、加载站点配置。
   - 10:30：联调确认 → 测试图片上传和识别功能 → 记录初始数据快照。
   - 11:30：**执行一次重启测试，验证所有服务开机自启**。
   - 12:00：交付客户验收（保留命令行窗口便于随时排查）。

---

## 10. 附录：快速回滚方案

如需回滚，可按以下步骤恢复老版本（假设老版本仍部署在 `/opt/fankong_prev`）：

1. `./node_modules/.bin/pm2 stop fk-server`
2. `sudo systemctl stop nginx`
3. 将 `/opt/fankong_prev` 切换为 `/opt/fankong`
4. 恢复老版本的 Nginx 配置并 `sudo systemctl restart nginx`
5. 重启老版本后端 `pm2 start ...`

部署期间如遇未覆盖的问题，请记录命令及错误信息，便于后续快速定位。

---

## 11. 与 yellow 项目共存说明

如果服务器上同时部署了 `yellow` 和 `fankong` 项目，请注意以下区别：

| 项目 | yellow | fankong |
|------|--------|---------|
| 后端端口 | 8000 | 8001 |
| 前端端口 | 5001 | 8080 |
| 数据库名 | yellow_db | fankong_db |
| PM2 进程名 | yellow-server | fk-server |
| Nginx 配置 | yellow.conf | fankong.conf |

两个项目可以共存，互不影响。

---

## 12. 离线部署 Python 依赖准备（重要）

由于部署机无网络，无法在线安装 Python 依赖，需要提前准备：

### 12.1 方案一：在有网络的 Linux 机器上创建 venv（推荐）

如果有 Linux 机器（架构需与部署机一致，如 arm64）：

```bash
# 1. 创建虚拟环境
python3 -m venv venv

# 2. 激活虚拟环境
source venv/bin/activate

# 3. 升级 pip
pip install --upgrade pip

# 4. 安装依赖
pip install torch torchvision pillow numpy

# 5. 验证安装
python -c "import torch; print('PyTorch 版本:', torch.__version__)"

# 6. 退出虚拟环境
deactivate

# 7. 将整个 venv 目录打包到部署包中
# 确保 venv 目录在 fk-server.zip 中，或单独复制
```

### 12.2 方案二：准备离线安装包

如果有 `requirements.txt`，可以在有网络的 Linux 机器上下载离线安装包：

```bash
# 在有网络的 Linux 机器上
cd /path/to/fk-server
mkdir -p python-packages
pip download torch torchvision pillow numpy -d python-packages
```

在部署机上使用离线安装包：

```bash
cd /opt/fankong/fk-server
python3 -m venv venv
venv/bin/pip install --no-index --find-links=python-packages torch torchvision pillow numpy
```

### 12.3 注意事项

1. **架构匹配**：
   - 部署机是 arm64：创建的 venv 也必须是 arm64 架构
   - 部署机是 x86_64：创建的 venv 也必须是 x86_64 架构
   - 检查部署机架构：`uname -m`（arm64 显示 `aarch64`，x86_64 显示 `x86_64`）

2. **Python 版本**：建议使用相同或兼容的 Python 版本（3.8+）

3. **文件大小**：包含 PyTorch 的 venv 体积较大（约 2-3GB），确保部署包空间充足

4. **验证 venv**：
   ```bash
   # Windows 上验证（应该看到 Scripts/python.exe）
   dir venv\Scripts\python.exe
   
   # Linux 上验证（应该看到 bin/python）
   ls venv/bin/python
   ```

---

**祝部署顺利！**
如果已经用旧名称启动了服务
如果之前用 fankong-server 启动过，需要先删除旧进程，然后用新名称重新启动：
cd /opt/fankong/fk-server

# 1. 查看当前进程状态
./node_modules/.bin/pm2 status

# 2. 如果存在 fankong-server 进程，先删除它
./node_modules/.bin/pm2 delete fankong-server

# 3. 用新名称 fk-server 启动服务
./node_modules/.bin/pm2 start src/app.js \
  --name fk-server \
  --node-args="--require dotenv/config"

# 4. 保存进程列表
./node_modules/.bin/pm2 save

# 5. 验证
./node_modules/.bin/pm2 status
# 应该显示 fk-server 为 online

以后重启服务
cd /opt/fankong/fk-server

# 重启后端（进程名是 fk-server）
./node_modules/.bin/pm2 restart fk-server

# 查看日志
./node_modules/.bin/pm2 logs fk-server --lines 50

---

## 13. 模型替换指南

### 13.1 模型要求
模型格式：.pth（PyTorch 保存的模型）
模型架构：基于 ResNet50 的二分类模型
模型结构：
输入：224x224 RGB 图片
输出：2 个类别（class1, class2）
最后一层：nn.Linear(num_ftrs, 2)

### 13.2 模型文件位置

- **本地开发**：`fk-server/models/`
- **部署环境**：`/opt/fankong/fk-server/models/`

### 13.3 替换步骤

#### 方案一：直接替换（推荐）

```bash
# 1. 备份旧模型（可选但推荐）
cd fk-server/models
cp resnet50_xjr.pth resnet50_xjr.pth.backup
cp resnet50_tj.pth resnet50_tj.pth.backup

# 2. 放置新模型文件
# 将新训练好的模型文件复制到 models 目录
# 目标检测模型：resnet50_xjr.pth（或新文件名）
# 头巾检测模型：resnet50_tj.pth（或新文件名）

# 3. 如果使用新文件名，需要更新 .env 配置
# 编辑 fk-server/.env 文件
```

#### 方案二：使用新文件名（保留旧模型）

```bash
# 1. 将新模型放到 models 目录，使用新文件名
# 例如：resnet50_xjr_v2.pth, resnet50_tj_v2.pth

# 2. 更新 .env 文件中的路径
MODEL_TARGET_PATH=./models/resnet50_xjr_v2.pth
MODEL_HAT_PATH=./models/resnet50_tj_v2.pth

# 3. 重启服务
```

编辑 `fk-server/.env` 文件：

```env
# 模型路径配置
# 如果使用默认文件名，可以保持原样
MODEL_TARGET_PATH=./models/resnet50_xjr.pth
MODEL_HAT_PATH=./models/resnet50_tj.pth

# 如果使用新文件名，修改为：
# MODEL_TARGET_PATH=./models/你的新模型名.pth
# MODEL_HAT_PATH=./models/你的新模型名.pth

# 如果使用绝对路径：
# MODEL_TARGET_PATH=/opt/fankong/fk-server/models/resnet50_xjr.pth
# MODEL_HAT_PATH=/opt/fankong/fk-server/models/resnet50_tj.pth
```

### 13.5 验证模型

#### 本地开发环境

```bash
cd fk-server

# 方式1：使用 Python 直接测试
python scripts/inference.py \
  --image <测试图片路径> \
  --target-model models/resnet50_xjr.pth \
  --hat-model models/resnet50_tj.pth

# 方式2：使用 venv 中的 Python（如果已激活 venv）
venv\Scripts\python.exe scripts/inference.py \
  --image <测试图片路径> \
  --target-model models/resnet50_xjr.pth \
  --hat-model models/resnet50_tj.pth
```

#### 部署环境（Linux）

```bash
cd /opt/fankong/fk-server

# 使用 venv 中的 Python 测试
venv/bin/python scripts/inference.py \
  --image <测试图片路径> \
  --target-model models/resnet50_xjr.pth \
  --hat-model models/resnet50_tj.pth
```

### 13.6 重启服务

#### 本地开发

```bash
# 如果使用 nodemon，会自动重启
# 如果手动启动，按 Ctrl+C 停止后重新运行
npm run dev
```

#### 部署环境（PM2）

```bash
cd /opt/fankong/fk-server
./node_modules/.bin/pm2 restart fk-server

# 查看日志确认模型加载成功
./node_modules/.bin/pm2 logs fk-server --lines 50
```

### 13.7 完整替换示例

```bash
# 1. 进入项目目录
cd fk-server

# 2. 备份旧模型
mkdir -p models/backup
cp models/resnet50_xjr.pth models/backup/resnet50_xjr_$(date +%Y%m%d).pth
cp models/resnet50_tj.pth models/backup/resnet50_tj_$(date +%Y%m%d).pth

# 3. 复制新模型（假设新模型在 /path/to/new/models/）
cp /path/to/new/models/resnet50_xjr_v2.pth models/
cp /path/to/new/models/resnet50_tj_v2.pth models/

# 4. 更新 .env 文件
# 编辑 .env，修改：
# MODEL_TARGET_PATH=./models/resnet50_xjr_v2.pth
# MODEL_HAT_PATH=./models/resnet50_tj_v2.pth

# 5. 测试新模型
python scripts/inference.py \
  --image data/uploads/photos/test.jpg \
  --target-model models/resnet50_xjr_v2.pth \
  --hat-model models/resnet50_tj_v2.pth

# 6. 如果测试通过，重启服务
# 本地：npm run dev
# 部署：./node_modules/.bin/pm2 restart fk-server
```

### 13.8 故障排查

如果替换后出现问题：

1. **检查模型文件是否存在**
   ```bash
   ls -lh models/*.pth
   ```

2. **检查模型文件权限**
   ```bash
   chmod 644 models/*.pth
   ```

3. **查看服务日志**
   ```bash
   # PM2
   ./node_modules/.bin/pm2 logs fk-server
   ```

4. **验证模型格式**
   ```python
   import torch
   model = torch.load('models/resnet50_xjr.pth', map_location='cpu')
   print(type(model))  # 应该是 dict 或 OrderedDict
   ```

5. **回滚到旧模型**
   ```bash
   # 恢复备份
   cp models/backup/resnet50_xjr_*.pth models/resnet50_xjr.pth
   cp models/backup/resnet50_tj_*.pth models/resnet50_tj.pth
   
   # 恢复 .env 配置
   # MODEL_TARGET_PATH=./models/resnet50_xjr.pth
   # MODEL_HAT_PATH=./models/resnet50_tj.pth
   
   # 重启服务
   ```

按以上步骤操作即可完成模型替换。

---

## 14. 配置华为 Ascend 推理卡（可选）

如果服务器安装了华为 Ascend 推理卡，可以启用推理加速功能。本节介绍如何在 PM2 启动时激活 Ascend 驱动。

> **注意**：使用 Ascend 推理卡需要确保：
> 1. Ascend 驱动已正确安装
> 2. Python 环境中的 PyTorch 支持 Ascend（如 `torch-npu`）
> 3. 模型推理代码支持 Ascend 设备

### 14.1 创建启动脚本

在部署机上创建启动脚本，用于在 PM2 启动时激活 Ascend 驱动：

```bash
cd /opt/fankong/fk-server

# 创建启动脚本
cat > start_with_ascend.sh << 'EOF'
#!/bin/bash
# 华为 Ascend 推理卡启动脚本
# 用于 PM2 启动 Node.js 后端服务

# 激活 Ascend 推理卡驱动（如果存在）
if [ -f "/usr/local/Ascend/ascend-toolkit/set_env.sh" ]; then
    echo "🔧 激活华为 Ascend 推理卡驱动..."
    source /usr/local/Ascend/ascend-toolkit/set_env.sh
    export PYTHONUNBUFFERED=1
    
    # 验证环境变量是否设置成功
    if [ -n "$ASCEND_TOOLKIT_HOME" ]; then
        echo "✅ Ascend 驱动已激活: $ASCEND_TOOLKIT_HOME"
    else
        echo "⚠️  警告: Ascend 环境变量未设置，可能无法使用推理加速"
    fi
else
    echo "⚠️  警告: Ascend 驱动文件不存在，将使用 CPU 推理"
fi

# 启动 Node.js 服务
# 注意：使用 exec 确保环境变量被正确传递
# 如果传入了参数，使用参数；否则使用默认值
if [ $# -gt 0 ]; then
    exec node "$@"
else
    exec node src/app.js --require dotenv/config
fi
EOF

# 赋予执行权限
chmod +x start_with_ascend.sh
```

### 14.2 使用启动脚本启动 PM2

如果之前已经启动了服务，需要先停止并删除旧进程：

```bash
cd /opt/fankong/fk-server

# 1. 停止并删除旧进程（如果存在）
./node_modules/.bin/pm2 stop fk-server 2>/dev/null || true
./node_modules/.bin/pm2 delete fk-server 2>/dev/null || true

# 2. 使用启动脚本启动 PM2
# 方式一：传递参数给脚本（推荐）
./node_modules/.bin/pm2 start start_with_ascend.sh \
  --name fk-server \
  --interpreter bash \
  -- src/app.js --require dotenv/config

# 方式二：如果脚本有默认参数，也可以直接启动
# ./node_modules/.bin/pm2 start start_with_ascend.sh \
#   --name fk-server \
#   --interpreter bash

# 3. 保存 PM2 配置
./node_modules/.bin/pm2 save

# 4. 查看日志，确认 Ascend 是否激活
./node_modules/.bin/pm2 logs fk-server --lines 20
```

### 14.3 验证 Ascend 是否生效

执行以下命令验证 Ascend 驱动是否成功激活：

```bash
# 1. 查看 PM2 日志，应该看到 "✅ Ascend 驱动已激活"
./node_modules/.bin/pm2 logs fk-server | grep -i ascend

# 2. 检查环境变量（通过 PM2 执行命令）
./node_modules/.bin/pm2 describe fk-server | grep -i env

# 3. 测试推理功能
# 上传一张图片，观察推理是否正常
# 如果使用 Ascend，推理速度应该更快

# 4. 检查 Python 进程的环境变量（可选）
# 在推理时，查看 Python 子进程是否继承了环境变量
```

### 14.4 故障排查

如果 Ascend 未生效，按以下步骤排查：

```bash
# 1. 检查驱动文件是否存在
ls -la /usr/local/Ascend/ascend-toolkit/set_env.sh

# 2. 手动测试激活
source /usr/local/Ascend/ascend-toolkit/set_env.sh
echo $ASCEND_TOOLKIT_HOME

# 3. 检查 Python 是否能检测到 Ascend
cd /opt/fankong/fk-server
venv/bin/python -c "import torch; print('可用设备:', torch.cuda.is_available() if hasattr(torch, 'cuda') else 'CPU only')"

# 4. 查看 PM2 进程的环境变量
./node_modules/.bin/pm2 describe fk-server
```

### 14.5 注意事项

1. **环境变量继承**：
   - `source` 设置的环境变量会被 `exec node` 后的 Node.js 进程继承
   - Node.js 通过 `spawn` 启动的 Python 子进程也会继承这些环境变量

2. **PyTorch 与 Ascend 兼容性**：
   - 确保 venv 中的 PyTorch 支持 Ascend（如 `torch-npu`）
   - 如果使用标准 PyTorch，即使激活了驱动，也可能无法使用 Ascend 加速

3. **设备选择**：
   - 当前 `inference.py` 默认使用 CPU
   - 如需使用 Ascend，需要修改设备选择逻辑，或确保 PyTorch 能自动检测到 Ascend 设备

4. **性能对比**：
   - 建议对比使用 Ascend 前后的推理速度
   - 如果 Ascend 未正确配置，会自动回退到 CPU

---

**祝部署顺利！**