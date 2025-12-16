import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, message, Modal } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { login, register } from '@/services/auth'
import { useUserStore } from '@/stores/useUserStore'
import './LoginPage.less'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login: loginStore } = useUserStore()
  const [loading, setLoading] = useState(false)
  const [registerModalVisible, setRegisterModalVisible] = useState(false)
  const [registerLoading, setRegisterLoading] = useState(false)
  const [registerForm] = Form.useForm()
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const onFinish = async (values) => {
    setLoading(true)
    try {
      const res = await login(values)
      if (res.status) {
        // 保存 token 和用户信息
        localStorage.setItem('token', res.data.token)
        loginStore(res.data)
        message.success('登录成功')
        navigate('/gallery')
      } else {
        message.error('登录失败: ' + res.msg)
      }
    } catch (error) {
      message.error('登录失败: ' + (error.response?.data?.msg || error.response?.data?.message || '请检查网络'))
    } finally {
      if (isMountedRef.current) {
        setLoading(false)
      }
    }
  }

  const onRegisterFinish = async (values) => {
    if (values.password !== values.confirmPassword) {
      message.error('两次输入的密码不一致')
      return
    }

    setRegisterLoading(true)
    try {
      const res = await register({
        username: values.username,
        password: values.password
      })
      if (res.status) {
        message.success('注册成功，请登录')
        setRegisterModalVisible(false)
        registerForm.resetFields()
      } else {
        message.error('注册失败: ' + res.msg)
      }
    } catch (error) {
      message.error('注册失败: ' + (error.response?.data?.msg || '请检查网络'))
    } finally {
      setRegisterLoading(false)
    }
  }

  const handleRegisterCancel = () => {
    setRegisterModalVisible(false)
    registerForm.resetFields()
  }

  return (
    <div className="login-page">
      <div className="background">
        <div className="glow"></div>
      </div>
      <div className="content">
        <div className="center-content">
          <h1>相关人员识别系统</h1>
          <p>- 基于深度学习的人员识别 -</p>
          
          <Form
            className="custom-form"
            name="login"
            onFinish={onFinish}
            autoComplete="off"
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入工号' }]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="请输入工号"
                size="large"
                autoComplete="username"
              />
            </Form.Item>
            
            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="请输入密码"
                size="large"
                autoComplete="current-password"
              />
            </Form.Item>
            
            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                className="magic-button"
                loading={loading}
                block
              >
                登录
              </Button>
            </Form.Item>
            
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <Button
                type="link"
                onClick={() => setRegisterModalVisible(true)}
                style={{ 
                  color: '#009fbb',
                  fontWeight: 500,
                  fontSize: '14px'
                }}
              >
                还没有账户？去注册
              </Button>
            </div>
          </Form>
        </div>
      </div>
      
      {/* 注册弹窗 */}
      <Modal
        title="用户注册"
        open={registerModalVisible}
        onCancel={handleRegisterCancel}
        footer={null}
        width={400}
        destroyOnClose
      >
        <Form
          form={registerForm}
          name="register"
          onFinish={onRegisterFinish}
          autoComplete="off"
          layout="vertical"
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, message: '用户名至少3个字符' },
              { max: 30, message: '用户名不能超过30个字符' }
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="请输入用户名（至少3个字符）"
              size="large"
            />
          </Form.Item>
          
          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6个字符' }
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="请输入密码（至少6位）"
              size="large"
            />
          </Form.Item>
          
          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="请再次输入密码"
              size="large"
            />
          </Form.Item>
          
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={registerLoading}
              block
              size="large"
            >
              注册
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

