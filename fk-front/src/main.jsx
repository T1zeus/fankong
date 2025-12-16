import React from 'react'
import ReactDOM from 'react-dom'
import { RouterProvider } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/lib/locale/zh_CN'
import 'antd/dist/antd.css'
import { router } from './router'
import './index.css'

// 使用 React 17 兼容的渲染方式（Chrome 77 支持）
const rootElement = document.getElementById('root')

if (rootElement) {
  ReactDOM.render(
    <ConfigProvider locale={zhCN}>
      <RouterProvider router={router} />
    </ConfigProvider>,
    rootElement
  )
}
