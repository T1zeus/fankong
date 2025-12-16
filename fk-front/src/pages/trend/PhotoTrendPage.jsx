import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { getWeeklyStats } from '@/services/photo'
import './PhotoTrendPage.less'

// 定义颜色数组：戴头巾的目标人员、目标人员、戴头巾、其他
const CHART_COLORS = [
  'rgb(255, 119, 15)',  // 橙色 - 戴头巾的目标人员
  'rgb(145, 184, 34)',  // 绿色 - 目标人员
  'rgb(129, 216, 207)', // 青色 - 戴头巾
  'rgb(255, 231, 111)'  // 黄色 - 其他
]

export default function PhotoTrendPage() {
  const lineChartRef = useRef(null)
  const chartInstance = useRef(null)

  // 自动获取近一周日期
  const getWeeklyDates = () => {
    const dates = []
    const today = new Date()
    for (let i = 6; i >= 0; i--) {
      const date = new Date()
      date.setDate(today.getDate() - i)
      dates.push(date.toISOString().split('T')[0])
    }
    return dates
  }

  useEffect(() => {
    const initChart = async () => {
      if (!lineChartRef.current) return

      try {
        // 获取统计数据
        const dates = getWeeklyDates()
        let stats = {
          '戴头巾的目标人员': dates.map(() => Math.floor(Math.random() * 20) + 10),
          '目标人员': dates.map(() => Math.floor(Math.random() * 10) + 5),
          '戴头巾': dates.map(() => Math.floor(Math.random() * 25) + 15),
          '其他': dates.map(() => Math.floor(Math.random() * 8) + 3)
        }

        try {
          const response = await getWeeklyStats()
          if (response && typeof response === 'object') {
            stats = response
          }
        } catch (error) {
          console.error('获取近一周数据失败，使用模拟数据', error)
        }

        // 初始化图表
        chartInstance.current = echarts.init(lineChartRef.current)
        
        const option = {
          tooltip: {
            trigger: 'axis'
          },
          legend: {
            data: ['戴头巾的目标人员', '目标人员', '戴头巾', '其他'],
            top: 10
          },
          color: CHART_COLORS,
          xAxis: {
            type: 'category',
            data: dates
          },
          yAxis: {
            type: 'value'
          },
          series: [
            {
              name: '戴头巾的目标人员',
              type: 'line',
              data: stats['戴头巾的目标人员'] || []
            },
            {
              name: '目标人员',
              type: 'line',
              data: stats['目标人员'] || []
            },
            {
              name: '戴头巾',
              type: 'line',
              data: stats['戴头巾'] || []
            },
            {
              name: '其他',
              type: 'line',
              data: stats['其他'] || []
            }
          ]
        }

        chartInstance.current.setOption(option)
      } catch (error) {
        console.error('初始化图表失败', error)
      }
    }

    initChart()

    // 窗口大小改变时重新调整图表
    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [])

  return (
    <div className="trend-container">
      <div className="main-content">
        <h1 className="page-title">近一周趋势统计</h1>
        <div ref={lineChartRef} className="chart"></div>
      </div>
    </div>
  )
}

