import { useState, useEffect, useRef } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import { 
  UploadOutlined, 
  PictureOutlined, 
  FolderOutlined,
  LineChartOutlined
} from '@ant-design/icons'
import SettingsModal from '@/components/SettingsModal/SettingsModal'
import './MainLayout.less'

const { Sider, Content } = Layout

const menuItems = [
  {
    key: 'upload',
    icon: <UploadOutlined />,
    label: '上传图片',
    path: '/upload'
  },
  {
    key: 'folder',
    icon: <FolderOutlined />,
    label: '检测结果',
    path: '/folder'
  },
  {
    key: 'trend',
    icon: <LineChartOutlined />,
    label: '趋势统计',
    path: '/trend'
  }
]

export default function MainLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [selectedKey, setSelectedKey] = useState('gallery')
  const [settingsVisible, setSettingsVisible] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    // 根据当前路径设置选中的菜单项
    const currentPath = location.pathname
    const currentItem = menuItems.find(item => currentPath.includes(item.key))
    if (currentItem) {
      if (isMountedRef.current) {
        setSelectedKey(currentItem.key)
      }
    }
  }, [location])

  const handleMenuClick = ({ key }) => {
    const item = menuItems.find(i => i.key === key)
    if (item) {
      navigate(item.path)
      if (isMountedRef.current) {
        setSelectedKey(key)
      }
    }
  }

  return (
    <Layout className="main-layout" style={{ height: '100vh' }}>
      <Sider width={100} className="sidebar">
        <div className="bubbles">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className="bubble"
              style={{
                '--delay': `${Math.random() * 8}s`,
                '--size': `${5 + Math.random() * 8}px`,
                '--left': `${Math.random() * 100}%`
              }}
            />
          ))}
        </div>
        
        <div className="nav-logo">
          <img src="/photos/police.png" alt="logo" onError={(e) => { e.target.style.display = 'none' }} />
          <span>系统</span>
        </div>

        <Menu
          className="transparent-menu"
          mode="vertical"
          selectedKeys={[selectedKey]}
          onClick={handleMenuClick}
          items={menuItems}
        />

        <div className="bottom-icons">
          <div className="icon-button" onClick={() => setSettingsVisible(true)}>
            <img src="/photos/shezhi.png" alt="设置" className="custom-icon" />
          </div>
          <div className="icon-button" onClick={() => navigate('/upload')}>
            <img src="/photos/shouye.png" alt="首页" className="custom-icon" />
          </div>
        </div>
      </Sider>

      <Content className="main-content">
        <Outlet />
      </Content>

      <SettingsModal
        visible={settingsVisible}
        onCancel={() => setSettingsVisible(false)}
      />
    </Layout>
  )
}

