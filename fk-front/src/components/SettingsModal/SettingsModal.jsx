import { Modal, Descriptions, Typography } from 'antd'
import { InfoCircleOutlined } from '@ant-design/icons'
import { API_BASE_URL } from '@/config/constants'
import './SettingsModal.less'

const { Text } = Typography

export default function SettingsModal({ visible, onCancel }) {

  return (
    <Modal
      title="设置"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={600}
      destroyOnClose
    >
      <div className="settings-content">
        <div className="settings-section">
          <h3>
            <InfoCircleOutlined style={{ marginRight: 8 }} />
            系统信息
          </h3>
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="API 地址">
              <Text code>{API_BASE_URL}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="前端版本">
              <Text>1.0.0</Text>
            </Descriptions.Item>
          </Descriptions>
        </div>
      </div>
    </Modal>
  )
}

