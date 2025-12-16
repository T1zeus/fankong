import { useState, useRef, useEffect } from 'react'
import { Button, Form, message, Select } from 'antd'
import { FolderOutlined } from '@ant-design/icons'
import { uploadPhoto, getPhotoStats } from '@/services/photo'
import { getFolders } from '@/services/folder'
import * as echarts from 'echarts'
import './UploadPhotoPage.less'

const { Option } = Select

// 定义颜色数组：戴头巾的目标人员、目标人员、戴头巾、其他
const CHART_COLORS = [
  'rgb(218, 74, 84)',  // 红色 - 戴头巾的目标人员
  'rgb(165, 204, 56)',  // 绿色 - 目标人员
  'rgb(38, 144, 219)', // 蓝色 - 戴头巾
  'rgb(255, 231, 111)'  // 黄色 - 其他
]

const initPieOption = () => ({
  title: { text: '上传结果统计', left: 'center' },
  tooltip: { trigger: 'item' },
  legend: { orient: 'vertical', left: 'left' },
  color: CHART_COLORS,
  series: [{
    name: '分析结果',
    type: 'pie',
    radius: '50%',
    data: [],
    emphasis: {
      itemStyle: {
        shadowBlur: 10,
        shadowOffsetX: 0,
        shadowColor: 'rgba(0, 0, 0, 0.5)'
      }
    }
  }]
})

const initBarOption = () => ({
  title: { text: '上传结果统计', left: 'center' },
  tooltip: { trigger: 'axis' },
  color: CHART_COLORS,
  xAxis: {
    type: 'category',
    data: ['戴头巾的目标人员', '目标人员', '戴头巾', '其他']
  },
  yAxis: { type: 'value' },
  series: [{
    data: [],
    type: 'bar',
    itemStyle: {
      color: (params) => {
        return CHART_COLORS[params.dataIndex] || CHART_COLORS[0]
      }
    }
  }]
})

export default function UploadPhotoPage() {
  const [form] = Form.useForm()
  const [uploading, setUploading] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [fileList, setFileList] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const [selectedFolder, setSelectedFolder] = useState(null) // 选中的文件夹（用于统计）
  const [folders, setFolders] = useState([]) // 文件夹列表
  const selectedFolderRef = useRef(null) // 使用 ref 保存最新的选中文件夹，供定时器使用
  const folderInputRef = useRef(null)
  const pieChartRef = useRef(null)
  const barChartRef = useRef(null)
  const pieChartInstance = useRef(null)
  const barChartInstance = useRef(null)

  useEffect(() => {
    // 初始化 ref
    selectedFolderRef.current = selectedFolder
    
    // 初始化饼形图
    if (pieChartRef.current) {
      pieChartInstance.current = echarts.init(pieChartRef.current)
      pieChartInstance.current.setOption(initPieOption())
    }

    // 初始化柱状图
    if (barChartRef.current) {
      barChartInstance.current = echarts.init(barChartRef.current)
      barChartInstance.current.setOption(initBarOption())
    }

    // 加载文件夹列表
    loadFolders()
    
    // 载入时直接拉取数据库数据
    fetchStats()
    
    // 轮询方案，每隔 5 秒拉取统计数据（使用 ref 获取最新的 selectedFolder）
    const timer = setInterval(() => {
      // 使用 ref 获取最新的 selectedFolder 值
      const currentFolder = selectedFolderRef.current
      fetchStatsWithFolder(currentFolder)
    }, 5000)
    
    return () => {
      clearInterval(timer)
      pieChartInstance.current?.dispose()
      barChartInstance.current?.dispose()
      pieChartInstance.current = null
      barChartInstance.current = null
    }
  }, [])

  // 当选中文件夹变化时，更新 ref 并重新获取统计
  useEffect(() => {
    selectedFolderRef.current = selectedFolder
    fetchStats()
  }, [selectedFolder])

  const loadFolders = async () => {
    try {
      const res = await getFolders({ page: 1, page_size: 1000 })
      setFolders(res.folders || [])
    } catch (error) {
      console.error('获取文件夹列表失败', error)
    }
  }

  const handleFolderChange = (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const validFiles = files.filter(file => {
      const isImage = file.type.startsWith('image/')
      const isLt10M = file.size / 1024 / 1024 < 10
      return isImage && isLt10M
    })

    if (validFiles.length === 0) {
      message.error('文件夹中没有符合要求的图片')
      return
    }

    // 获取文件夹名（从第一个文件的路径中提取）
    const firstFile = files[0]
    if (firstFile.webkitRelativePath) {
      const parts = firstFile.webkitRelativePath.split('/')
      if (parts.length > 1) {
        setFolderName(parts[0])
      }
    }

    setFileList(validFiles)
    form.setFieldsValue({ photos: validFiles })
  }

  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.error('请选择文件夹')
      return
    }

    setUploading(true)
    setCurrentIndex(0)
    setTotalCount(fileList.length)

    try {
      // 逐个上传文件（自动按日期分类）
      for (let i = 0; i < fileList.length; i++) {
        setCurrentIndex(i + 1)
        const formData = new FormData()
        formData.append('photo', fileList[i])
        // 不再传递 folder 参数，后端会自动创建日期文件夹

        try {
          await uploadPhoto(formData)
        } catch (error) {
          console.error(`上传第 ${i + 1} 张图片失败:`, error)
        }
      }

      message.success('上传完成，已自动按日期分类')
      setFileList([])
      setFolderName('')
      form.resetFields()
      
      // 刷新文件夹列表和统计
      await loadFolders()
      await fetchStats()
    } catch (error) {
      message.error('上传失败: ' + (error.message || '未知错误'))
    } finally {
      setUploading(false)
      setCurrentIndex(0)
      setTotalCount(0)
    }
  }

  // 带参数的 fetchStats，供定时器使用
  const fetchStatsWithFolder = async (folder = null) => {
    try {
      // 如果没有选择文件夹，直接显示0数据
      if (!folder) {
        const titleText = '上传结果统计'
        
        // 更新饼形图
        if (pieChartInstance.current) {
          const pieOption = pieChartInstance.current.getOption()
          pieOption.title.text = titleText
          pieOption.series[0].data = [
            { value: 0, name: '戴头巾的目标人员' },
            { value: 0, name: '目标人员' },
            { value: 0, name: '戴头巾' },
            { value: 0, name: '其他' }
          ]
          pieChartInstance.current.setOption(pieOption)
        }
        
        // 更新柱状图
        if (barChartInstance.current) {
          const barOption = barChartInstance.current.getOption()
          barOption.title.text = titleText
          barOption.series[0].data = [0, 0, 0, 0]
          barChartInstance.current.setOption(barOption)
        }
        return
      }
      
      // 根据选中的文件夹获取统计
      const stats = await getPhotoStats(folder)
      
      // 更新图表标题
      const titleText = `上传结果统计（${folder}）`
      
      // 更新饼形图
      if (pieChartInstance.current && stats && stats.pie) {
        const pieOption = pieChartInstance.current.getOption()
        pieOption.title.text = titleText
        pieOption.series[0].data = [
          { value: stats.pie['戴头巾的目标人员'] || 0, name: '戴头巾的目标人员' },
          { value: stats.pie['目标人员'] || 0, name: '目标人员' },
          { value: stats.pie['戴头巾'] || 0, name: '戴头巾' },
          { value: stats.pie['其他'] || 0, name: '其他' }
        ]
        pieChartInstance.current.setOption(pieOption)
      }
      // 更新柱状图
      if (barChartInstance.current && stats && stats.bar) {
        const barOption = barChartInstance.current.getOption()
        barOption.title.text = titleText
        barOption.series[0].data = stats.bar
        barChartInstance.current.setOption(barOption)
      }
    } catch (error) {
      console.error('获取统计数据失败', error)
    }
  }

  // 使用当前 selectedFolder 的 fetchStats，供组件直接调用
  const fetchStats = async () => {
    return fetchStatsWithFolder(selectedFolder)
  }

  return (
    <div className="upload-container">
      <div className="upload-area">
        <h1 className="upload-title">上传图片文件夹</h1>
        <Form form={form} className="upload-form">
          <Form.Item name="photos">
            <div className="folder-input">
              <Button
                className="folder-btn"
                icon={<FolderOutlined />}
                onClick={() => folderInputRef.current?.click()}
                disabled={uploading}
              >
                选择文件夹
              </Button>
              {folderName && (
                <span className="folder-name" style={{ marginLeft: 12, color: '#666' }}>
                  已选择: {folderName} ({fileList.length} 张图片)
                </span>
              )}
            </div>
          </Form.Item>
          <div className="upload-tip">
            只能上传文件夹中的 JPG/PNG 文件，且每个文件小于10MB
          </div>
        </Form>

        <Button
          type="primary"
          className="upload-btn"
          onClick={handleUpload}
          loading={uploading}
          disabled={fileList.length === 0}
        >
          分析
        </Button>

        {uploading && fileList.length > 0 && (
          <div className="uploading-tip">
            正在处理第 {currentIndex} / {totalCount} 张图片...
          </div>
        )}

        <input
          type="file"
          directory=""
          webkitdirectory=""
          multiple
          ref={folderInputRef}
          onChange={handleFolderChange}
          style={{ display: 'none' }}
        />

        <div className="illustration-area">
          <img src="/photos/man.png" alt="示例" className="illustration-image" />
          <p className="illustration-text">上传图片示例如上图所示，人脸面积占据图片大部分</p>
        </div>
      </div>

      <div className="chart-area">
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#666' }}>选择文件夹查看统计：</span>
          <Select
            placeholder="全部数据"
            allowClear
            value={selectedFolder}
            onChange={(value) => {
              setSelectedFolder(value)
            }}
            style={{ width: 200 }}
            showSearch
            filterOption={(input, option) =>
              (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
            }
          >
            {folders.map((folder) => (
              <Option key={folder.id} value={folder.name}>
                {folder.name} ({folder.count || 0} 人)
              </Option>
            ))}
          </Select>
        </div>
        <div className="chart" ref={pieChartRef}></div>
        <div className="chart" ref={barChartRef}></div>
      </div>
    </div>
  )
}

