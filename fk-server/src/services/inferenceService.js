/**
 * 推理服务
 * 调用 Python 脚本进行图片识别
 */

const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')

// 获取项目根目录（fk-server 目录）
const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

/**
 * 规范化路径：将相对路径转换为绝对路径
 * @param {string} filePath - 文件路径（可能是相对路径或绝对路径）
 * @param {string} baseDir - 基准目录（默认为项目根目录）
 * @returns {string} 绝对路径
 */
function normalizePath(filePath, baseDir = PROJECT_ROOT) {
  if (!filePath) return filePath
  // 如果是绝对路径，直接返回（规范化处理）
  if (path.isAbsolute(filePath)) {
    return path.normalize(filePath)
  }
  // 如果是相对路径，基于项目根目录解析
  return path.resolve(baseDir, filePath)
}

// Python 推理脚本路径
const INFERENCE_SCRIPT_RAW = process.env.INFERENCE_SCRIPT || 
  path.join('scripts', 'inference.py')
const INFERENCE_SCRIPT = normalizePath(INFERENCE_SCRIPT_RAW)

// 模型路径（从环境变量读取，或使用默认路径）
const MODEL_TARGET_PATH_RAW = process.env.MODEL_TARGET_PATH || 
  path.join('models', 'resnet50_xjr.pth')
const MODEL_TARGET_PATH = normalizePath(MODEL_TARGET_PATH_RAW)

const MODEL_HAT_PATH_RAW = process.env.MODEL_HAT_PATH || 
  path.join('models', 'resnet50_tj.pth')
const MODEL_HAT_PATH = normalizePath(MODEL_HAT_PATH_RAW)

// Python 命令（支持 python3）
const PYTHON_CMD = process.env.PYTHON_CMD || 'python'

/**
 * 调用 Python 脚本进行推理
 * @param {string} imagePath - 图片路径
 * @returns {Promise<Object>} 推理结果 { is_target: boolean, has_hat: boolean }
 */
async function inferImage(imagePath) {
  return new Promise((resolve, reject) => {
    // 规范化图片路径（如果是相对路径）
    const normalizedImagePath = path.isAbsolute(imagePath) 
      ? imagePath 
      : path.resolve(PROJECT_ROOT, imagePath)

    // 检查文件是否存在
    if (!fs.existsSync(normalizedImagePath)) {
      return reject(new Error(`图片文件不存在: ${normalizedImagePath}`))
    }

    // 检查模型文件是否存在
    if (!fs.existsSync(MODEL_TARGET_PATH)) {
      return reject(new Error(`目标检测模型文件不存在: ${MODEL_TARGET_PATH}`))
    }
    if (!fs.existsSync(MODEL_HAT_PATH)) {
      return reject(new Error(`头巾检测模型文件不存在: ${MODEL_HAT_PATH}`))
    }

    // 检查推理脚本是否存在
    if (!fs.existsSync(INFERENCE_SCRIPT)) {
      return reject(new Error(`推理脚本不存在: ${INFERENCE_SCRIPT}`))
    }

    // 调用 Python 脚本
    const pythonProcess = spawn(PYTHON_CMD, [
      INFERENCE_SCRIPT,
      '--image', normalizedImagePath,
      '--target-model', MODEL_TARGET_PATH,
      '--hat-model', MODEL_HAT_PATH
    ], {
      cwd: path.dirname(INFERENCE_SCRIPT),
      stdio: ['ignore', 'pipe', 'pipe']
    })

    let stdout = ''
    let stderr = ''

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`推理失败: ${stderr || stdout}`))
      }

      try {
        // 解析 JSON 输出
        const result = JSON.parse(stdout.trim())
        resolve({
          is_target: result.is_target || false,
          has_hat: result.has_hat || false,
          target_prob: result.target_prob || 0,
          hat_prob: result.hat_prob || 0
        })
      } catch (error) {
        reject(new Error(`解析推理结果失败: ${error.message}\n输出: ${stdout}`))
      }
    })

    pythonProcess.on('error', (error) => {
      reject(new Error(`启动推理进程失败: ${error.message}`))
    })
  })
}

module.exports = {
  inferImage,
}

