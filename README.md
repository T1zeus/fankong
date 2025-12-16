# fankong
松江分局AI项目——反恐

启动准备
编辑 fk/back/LLM_Django/LLM_Django/settings.py，修改数据库配置：
部署机的MySQL配置
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "NAME": "",  # llm2 or llm4
        "USER": "root",
        "PASSWORD": "1qaz@WSX3edc",
        "HOST": "38.160.70.39",
        "PORT": "3306"
    }
}

安装 Python 依赖
在 fk/back/LLM_Django/ 目录下：
# 创建虚拟环境（推荐）
python -m venv venv

# 激活虚拟环境
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# 5. 升级 pip
python -m pip install --upgrade pip

#配置镜像源
Windows 配置：
Pip config set global.index-url https://mirrors.aliyun.com/pypi/simple/

Linux/Mac 配置：
pip config set global.index-url https://mirrors.aliyun.com/pypi/simple/

# 安装依赖
pip install -r requirements.txt


配置数据库
1.1 创建 MySQL 数据库
打开 MySQL 命令行或客户端（如 MySQL Workbench、Navicat），执行：
CREATE DATABASE llm_local CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

1.2 修改 Django 数据库配置
编辑 fk/back/LLM_Django/LLM_Django/settings.py，找到数据库配置部分（大约第 101-110 行），修改为：
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "NAME": "llm_local",  # 你创建的数据库名
        "USER": "root",  # 你的MySQL用户名
        "PASSWORD": "your_password",  # 你的MySQL密码
        "HOST": "127.0.0.1",  # 本地数据库
        "PORT": "3306"
    }
}

1.3 配置 PyMySQL（如果 mysqlclient 安装失败）
在 settings.py 文件的最开头（在所有 import 之前）添加：
import pymysql
pymysql.install_as_MySQLdb()

第二步：执行数据库迁移
# 确保在虚拟环境中，在项目目录下
cd D:\workspace\fankong\fk\back\LLM_Django

# 生成迁移文件
python manage.py makemigrations

# 执行迁移
python manage.py migrate


- **启动步骤**：
  1. **后端**  
     ```powershell
     cd fk\back\LLM_Django
     venv\Scripts\activate
     python manage.py runserver 0.0.0.0:8000
     ```
     保持窗口运行；若用 Docker MySQL，确保容器先启动。
  2. **前端**（另开终端）  
     ```powershell
     cd fk\front\AI
     npm install    # 首次或依赖变动时执行
     npm run dev
     ```
     控制台会显示访问地址，默认是 `http://127.0.0.1:5173`。


resnet
  1. 激活虚拟环境：
     ```bash
     # Windows PowerShell
     venv\Scripts\activate

ResNet50 模型训练完整指南

一、训练前准备
1. 检查数据目录结构
确保数据目录结构正确：
resnet18/
├── data/              # 头巾分类数据
│   ├── train/
│   │   ├── TJ/       # 戴头巾
│   │   └── W/        # 不戴头巾
│   └── val/
│       ├── TJ/
│       └── W/
└── datass/            # 人种分类数据
    ├── train/
    │   ├── HR/       # 汉族（非目标人群）
    │   └── XJ/       # 新疆人（目标人群）
    └── val/
        ├── HR/
        └── XJ/

2. 检查数据量
创建数据统计脚本 resnet18/check_data.py：
import os

def count_images(data_dir):
    """统计每个类别的图片数量"""
    for split in ['train', 'val']:
        split_dir = os.path.join(data_dir, split)
        if os.path.exists(split_dir):
            print(f"\n{split} 数据统计:")
            for cls in sorted(os.listdir(split_dir)):
                cls_dir = os.path.join(split_dir, cls)
                if os.path.isdir(cls_dir):
                    count = len([f for f in os.listdir(cls_dir) 
                                if f.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp'))])
                    print(f"  {cls}: {count} 张")

# 检查头巾分类数据
print("=" * 50)
print("头巾分类数据 (data/)")
print("=" * 50)
count_images('./data')

# 检查人种分类数据
print("\n" + "=" * 50)
print("人种分类数据 (datass/)")
print("=" * 50)
count_images('./datass')

运行检查：
cd resnet18
python check_data.py

建议：
每个类别至少 500+ 张训练图片
训练集和验证集比例约 8:2 或 7:3
两个类别数量尽量平衡

二、训练头巾分类模型
步骤 1：修改 main.py 配置
修改 main.py 第 32 行：
# 修改前
data_dir = './data'

# 确保指向头巾分类数据（已经是正确的）
data_dir = './data'  # 头巾分类数据

步骤 2：修改模型保存名称
修改 main.py 第 167 行：
# 保存模型（建议使用有意义的名称）
torch.save(model_ft.state_dict(), 'resnet50_tj.pth')  # 头巾模型

步骤 3：开始训练
# 1. 激活虚拟环境
cd D:\workspace\fankong\resnet18
venv\Scripts\activate

# 2. 运行训练
python main.py

三、训练人种分类模型

步骤 1：修改 main.py 配置
修改 main.py 第 32 行：
# 修改为
data_dir = './datass'  # 人种分类数据

步骤 2：修改模型保存名称
修改 main.py 第 167 行：
# 保存模型
torch.save(model_ft.state_dict(), 'resnet50_xjr.pth')  # 人种分类模型

步骤 3：开始训练
# 确保虚拟环境已激活
python main.py

步骤 4：训练完成
训练完成后会保存模型为 resnet50_xjr.pth

四、训练参数优化建议

如果准确率不理想，可以调整以下参数：
1. 修改学习率（第 130 行）
# 当前
optimizer_ft = optim.SGD(model_ft.parameters(), lr=0.001, momentum=0.9)

# 如果准确率提升很慢，可以尝试：
optimizer_ft = optim.SGD(model_ft.parameters(), lr=0.0001, momentum=0.9)  # 降低学习率

# 或使用 Adam 优化器
optimizer_ft = optim.Adam(model_ft.parameters(), lr=0.0001, weight_decay=1e-4)

2. 增加训练轮数（第 135 行）
# 当前
num_epochs=25

# 如果验证集准确率还在上升，可以增加：
num_epochs=50  # 或更多

3. 调整 Batch Size（第 38 行）
# 当前
batch_size=32

# 如果显存不足，减小：
batch_size=16

# 如果显存充足，可以增大（可能提升稳定性）：
batch_size=64

五、训练后验证
1. 使用 test.py 测试模型
修改 test.py 第 32 行，指向刚训练的模型：
# 测试头巾模型
model = load_model('resnet50_tj.pth').to(device)

# 或测试人种模型
model = load_model('resnet50_xjr.pth').to(device)

运行测试：
python test.py

2. 创建详细评估脚本
创建 resnet18/evaluate.py
运行评估：
python evaluate.py


六、部署模型到 fk-server
训练完成后，将模型文件复制到 fk-server/models/：
# 复制头巾模型
copy resnet50_tj.pth D:\workspace\fankong\fk-server\models\

# 复制人种模型
copy resnet50_xjr.pth D:\workspace\fankong\fk-server\models\

确保 fk-server/scripts/inference.py 中的模型路径正确（已配置）。

七、训练检查清单
训练前
[ ] 检查数据目录结构是否正确
[ ] 检查每个类别的数据量是否足够
[ ] 检查训练集和验证集是否平衡
[ ] 确认虚拟环境已激活
[ ] 确认有足够的磁盘空间（模型文件约 90MB）
训练头巾模型
[ ] 修改 data_dir = './data'
[ ] 修改保存名称为 resnet50_tj.pth
[ ] 运行 python main.py
[ ] 记录最佳验证准确率
[ ] 检查模型文件是否生成
训练人种模型
[ ] 修改 data_dir = './datass'
[ ] 修改保存名称为 resnet50_xjr.pth
[ ] 运行 python main.py
[ ] 记录最佳验证准确率
[ ] 检查模型文件是否生成
训练后
[ ] 使用 test.py 测试模型
[ ] 运行 evaluate.py 查看详细指标
[ ] 分析混淆矩阵，找出易混淆的类别
[ ] 将模型复制到 fk-server/models/
[ ] 测试实际部署效果

八、常见问题
问题	解决方案
显存不足	减小 batch_size 到 16 或 8
训练很慢	检查是否使用 GPU，或减小 batch_size
准确率不提升	检查数据质量，尝试调整学习率
过拟合	增加数据增强，或减少训练轮数
模型文件太大	这是正常的，ResNet50 约 90MB

九、快速训练命令总结
# 1. 进入项目目录
cd D:\workspace\fankong\resnet18

# 2. 激活虚拟环境
venv\Scripts\activate

# 3. 检查数据
python check_data.py

# 4. 训练头巾模型
# 修改 main.py: data_dir = './data', 保存为 'resnet50_tj.pth'
python main.py

# 5. 训练人种模型
# 修改 main.py: data_dir = './datass', 保存为 'resnet50_xjr.pth'
python main.py

# 6. 评估模型
python evaluate.py

# 7. 部署模型
copy resnet50_tj.pth ..\fk-server\models\
copy resnet50_xjr.pth ..\fk-server\models\