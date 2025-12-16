import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Button, Card, Empty, Modal, Form, Input, Select, message } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { getPhotoDetail, updatePhoto } from '@/services/photo'
import { resolveImageUrl } from '@/utils/image'
import 'leaflet/dist/leaflet.css'
import './PhotoDetailPage.less'

export default function PhotoDetailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [person, setPerson] = useState(null)
  const [editDialogVisible, setEditDialogVisible] = useState(false)
  const [editForm] = Form.useForm()
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const id = searchParams.get('id')
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const fetchPerson = async () => {
      if (!id) return
      try {
        const res = await getPhotoDetail(id)
        if (!isMountedRef.current) return
        setPerson(res)
        
        // 如果有经纬度，初始化地图
        if (res.longitude && res.latitude && mapRef.current) {
          // 动态导入 leaflet
          import('leaflet').then((L) => {
            if (!isMountedRef.current || !mapRef.current) return
            
            if (mapInstance.current) {
              mapInstance.current.remove()
            }
            
            const leaflet = L.default || L
            mapInstance.current = leaflet.map(mapRef.current).setView(
              [res.latitude, res.longitude],
              15
            )
            leaflet
              .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '',
              })
              .addTo(mapInstance.current)
            leaflet
              .marker([res.latitude, res.longitude])
              .addTo(mapInstance.current)
          }).catch((error) => {
            console.error('加载地图失败', error)
          })
        }
      } catch (error) {
        if (isMountedRef.current) {
          console.error('获取人员信息失败', error)
        }
      }
    }

    fetchPerson()

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [id])

  const goBackToGallery = () => {
    // 检查是否有返回参数
    const returnPage = searchParams.get('returnPage')
    const returnPageSize = searchParams.get('returnPageSize')
    const returnCategory = searchParams.get('returnCategory')
    const returnSearch = searchParams.get('returnSearch')
    const returnFolder = searchParams.get('returnFolder')
    
    if (returnPage) {
      // 有返回参数，构建返回 URL
      const params = new URLSearchParams()
      params.set('page', returnPage)
      if (returnPageSize) {
        params.set('pageSize', returnPageSize)
      }
      if (returnCategory) {
        params.set('category', returnCategory)
      }
      if (returnSearch) {
        params.set('search', returnSearch)
      }
      
      // 判断是返回文件夹页面还是总览页面
      if (returnFolder) {
        params.set('folder', returnFolder)
        navigate(`/folder-gallery?${params.toString()}`)
      } else {
        navigate(`/gallery?${params.toString()}`)
      }
    } else {
      // 没有返回参数，使用浏览器历史记录返回
      navigate(-1)
    }
  }

  const openEditDialog = () => {
    if (!person) return
    editForm.setFieldsValue({
      name: person.name || '',
      id_card_number: person.id_card_number || '',
      gender: person.gender || '',
      address: person.address || '',
      is_target: person.is_target ? true : false,
      has_hat: person.has_hat ? true : false,
    })
    setEditDialogVisible(true)
  }

  const confirmEdit = async () => {
    try {
      const values = await editForm.validateFields()
      await updatePhoto(id, {
        name: values.name,
        id_card_number: values.id_card_number,
        gender: values.gender,
        address: values.address,
        is_target: values.is_target,
        has_hat: values.has_hat,
      })
      message.success('修改成功')
      setEditDialogVisible(false)
      editForm.resetFields()
      // 重新获取详情数据
      const res = await getPhotoDetail(id)
      if (!isMountedRef.current) return
      setPerson(res)
    } catch (error) {
      if (error.errorFields) {
        // 表单验证错误
        return
      }
      message.error('修改失败: ' + (error.message || '未知错误'))
    }
  }

  return (
    <div className="photo-detail-page">
      <div className="detail-container">
        {person && (
          <>
            <img
              src={resolveImageUrl(person.photo)}
              alt="图片"
              className="detail-img-full"
            />
            <Card className="detail-card">
              <div className="detail-info">
                <div className="info-row">
                  <strong>姓名：</strong>
                  {person.name || '-'}
                </div>
                <div className="info-row">
                  <strong>编号：</strong>
                  {person.id_card_number || '-'}
                </div>
                <div className="info-row">
                  <strong>性别：</strong>
                  {person.gender || '-'}
                </div>
                <div className="info-row">
                  <strong>地址：</strong>
                  {person.address || '-'}
                </div>
                <div className="info-row">
                  <strong>是否戴头巾：</strong>
                  <span style={{ color: person.has_hat ? '#f56c6c' : '#67c23a', fontWeight: 500 }}>
                    {person.has_hat ? '是' : '否'}
                  </span>
                </div>
                <div className="info-row">
                  <strong>是否为目标人员：</strong>
                  <span style={{ color: person.is_target ? '#f56c6c' : '#67c23a', fontWeight: 500 }}>
                    {person.is_target ? '是' : '否'}
                  </span>
                </div>
                <div className="info-row">
                  <strong>检测时间：</strong>
                  {person.detect_time
                    ? person.detect_time.slice(0, 19).replace('T', ' ')
                    : '-'}
                </div>
              </div>
              {person.longitude && person.latitude && (
                <div ref={mapRef} className="map-container"></div>
              )}
            </Card>
          </>
        )}
        {!person && <Empty description="未找到人员信息" />}
      </div>
      <div className="bottom-btn-bar">
        <Button type="primary" ghost onClick={goBackToGallery}>
          返回
        </Button>
        {person && (
          <Button 
            type="primary" 
            icon={<EditOutlined />}
            onClick={openEditDialog}
            style={{ marginLeft: 12 }}
          >
            修改信息
          </Button>
        )}
      </div>

      <Modal
        title="修改人员信息"
        open={editDialogVisible}
        onOk={confirmEdit}
        onCancel={() => {
          setEditDialogVisible(false)
          editForm.resetFields()
        }}
        okText="确定"
        cancelText="取消"
        width={500}
        centered
      >
        <Form
          form={editForm}
          layout="vertical"
          initialValues={{
            is_target: false,
            has_hat: false,
          }}
        >
          <Form.Item
            label="姓名"
            name="name"
          >
            <Input placeholder="请输入姓名" />
          </Form.Item>
          <Form.Item
            label="编号"
            name="id_card_number"
          >
            <Input placeholder="请输入编号" />
          </Form.Item>
          <Form.Item
            label="性别"
            name="gender"
          >
            <Select placeholder="请选择性别" allowClear>
              <Select.Option value="男">男</Select.Option>
              <Select.Option value="女">女</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="地址"
            name="address"
          >
            <Input placeholder="请输入地址" />
          </Form.Item>
          <Form.Item
            label="是否为目标人员"
            name="is_target"
          >
            <Select placeholder="请选择">
              <Select.Option value={true}>是</Select.Option>
              <Select.Option value={false}>否</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="是否戴头巾"
            name="has_hat"
          >
            <Select placeholder="请选择">
              <Select.Option value={true}>是</Select.Option>
              <Select.Option value={false}>否</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
