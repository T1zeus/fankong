import { useState, useEffect, useRef, useCallback } from 'react'
import { Pagination, message, Modal, Select, Input } from 'antd'
import { DeleteOutlined, SearchOutlined } from '@ant-design/icons'
import { getPhotos, deletePhoto } from '@/services/photo'
import { resolveImageUrl } from '@/utils/image'
import { useNavigate, useSearchParams } from 'react-router-dom'
import './PhotoGalleryPage.less'

const { Option } = Select

export default function PhotoGalleryPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [photos, setPhotos] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(() => {
    const pageParam = searchParams.get('page')
    return pageParam ? parseInt(pageParam, 10) : 1
  })
  const [pageSize, setPageSize] = useState(() => {
    const pageSizeParam = searchParams.get('pageSize')
    return pageSizeParam ? parseInt(pageSizeParam, 10) : 12
  })
  const [categoryFilter, setCategoryFilter] = useState(() => {
    return searchParams.get('category') || ''
  })
  const [searchKeyword, setSearchKeyword] = useState(() => {
    return searchParams.get('search') || ''
  })
  const [hoverId, setHoverId] = useState(null)
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const fetchPhotos = useCallback(async () => {
    try {
      const res = await getPhotos({
        page,
        page_size: pageSize,
        category: categoryFilter || undefined,
        search: searchKeyword.trim() || undefined
      })
      if (!isMountedRef.current) return
      setPhotos(res.results || [])
      setTotal(res.total || 0)
    } catch (error) {
      if (isMountedRef.current) {
        console.error('获取图片列表失败', error)
      }
    }
  }, [page, pageSize, categoryFilter, searchKeyword])

  useEffect(() => {
    fetchPhotos()
  }, [fetchPhotos])

  const handleCategoryFilterChange = (value) => {
    setCategoryFilter(value || '')
    setPage(1)
    // 更新 URL 参数
    const newParams = new URLSearchParams(searchParams)
    if (value) {
      newParams.set('category', value)
    } else {
      newParams.delete('category')
    }
    newParams.set('page', '1')
    setSearchParams(newParams, { replace: true })
  }

  const handleSearchChange = (e) => {
    const value = e.target.value
    setSearchKeyword(value)
    setPage(1) // 搜索时重置到第一页
    // 更新 URL 参数
    const newParams = new URLSearchParams(searchParams)
    if (value.trim()) {
      newParams.set('search', value.trim())
    } else {
      newParams.delete('search')
    }
    newParams.set('page', '1')
    setSearchParams(newParams, { replace: true })
  }

  const handlePageChange = (val) => {
    setPage(val)
    // 更新 URL 参数
    const newParams = new URLSearchParams(searchParams)
    newParams.set('page', val.toString())
    setSearchParams(newParams, { replace: true })
  }

  const handlePageSizeChange = (current, size) => {
    setPageSize(size)
    setPage(1) // 改变每页数量时重置到第一页
    // 更新 URL 参数
    const newParams = new URLSearchParams(searchParams)
    newParams.set('pageSize', size.toString())
    newParams.set('page', '1')
    setSearchParams(newParams, { replace: true })
  }

  const openDeleteDialog = (id) => {
    setDeleteId(id)
    setDeleteDialogVisible(true)
  }

  const confirmDelete = async () => {
    if (!deleteId) {
      setDeleteDialogVisible(false)
      return
    }
    try {
      await deletePhoto(deleteId)
      setPhotos(photos.filter(item => item.id !== deleteId))
      setTotal(total > 0 ? total - 1 : 0)
      if (photos.length === 1 && page > 1) {
        setPage(page - 1)
        await fetchPhotos()
      }
      setDeleteDialogVisible(false)
      setDeleteId(null)
    } catch (error) {
      message.error('删除失败')
    }
  }

  const openDetail = (id) => {
    // 保存当前页面状态到 URL，以便返回时恢复
    const params = new URLSearchParams()
    params.set('id', id)
    params.set('returnPage', page.toString())
    params.set('returnPageSize', pageSize.toString())
    if (categoryFilter) {
      params.set('returnCategory', categoryFilter)
    }
    if (searchKeyword.trim()) {
      params.set('returnSearch', searchKeyword.trim())
    }
    navigate(`/detail?${params.toString()}`)
  }

  const getHoverKey = (item, idx) => {
    return item.id_card_number ? String(item.id_card_number) : `idx_${idx}`
  }

  return (
    <div className="gallery-page">
      <div className="page-header">
        <h1 className="page-title">图片分析结果</h1>
        <div className="header-actions">
          <Input
            placeholder="搜索姓名或身份证号"
            prefix={<SearchOutlined />}
            value={searchKeyword}
            onChange={handleSearchChange}
            allowClear
            style={{ width: 250, marginRight: 12 }}
            size="large"
          />
          <Select
            placeholder="请选择类别"
            className="filter-select"
            allowClear
            value={categoryFilter || undefined}
            onChange={handleCategoryFilterChange}
            style={{ width: 180 }}
          >
            <Option value="target_with_headscarf">戴头巾的目标人员</Option>
            <Option value="with_headscarf">戴头巾</Option>
            <Option value="target">目标人员</Option>
            <Option value="other">其它</Option>
          </Select>
        </div>
      </div>

      <div className="gallery-list">
        {photos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📷</div>
            <div className="empty-text">暂无图片数据</div>
          </div>
        ) : (
          photos.map((item, idx) => (
          <div
            key={item.id_card_number ? item.id_card_number : `idx_${idx}`}
            className="gallery-card"
            onMouseEnter={() => setHoverId(getHoverKey(item, idx))}
            onMouseLeave={() => setHoverId(null)}
            onClick={() => openDetail(item.id)}
            style={{ cursor: 'pointer' }}
          >
            <img
              src={resolveImageUrl(item.photo)}
              alt="图片"
              className="gallery-img"
            />
            <div className="gallery-info">
              <div className="info-row ellipsis">
                <strong>姓名：</strong>
                {item.name}
              </div>
              <div className="info-row ellipsis">
                <strong>编号：</strong>
                {item.id_card_number || '-'}
              </div>
              <div className="info-row ellipsis">
                <strong>相似度：</strong>
                {item.address || '-'}
              </div>
              <div className="info-row ellipsis">
                <strong>检测时间：</strong>
                {item.detect_time
                  ? item.detect_time.slice(0, 19).replace('T', ' ')
                  : ''}
              </div>
              <div className="info-row blank-row"></div>
            </div>
            {hoverId === getHoverKey(item, idx) && (
              <div
                className="delete-btn-bg"
                onClick={(e) => {
                  e.stopPropagation()
                  openDeleteDialog(item.id)
                }}
              >
                <DeleteOutlined style={{ fontSize: 28, color: '#fff' }} />
              </div>
            )}
          </div>
        ))
        )}
      </div>

      {total > 0 && (
        <div className="pagination">
          <Pagination
            current={page}
            total={total}
            pageSize={pageSize}
            onChange={handlePageChange}
            onShowSizeChange={handlePageSizeChange}
            showSizeChanger={true}
            showQuickJumper={total > pageSize}
            pageSizeOptions={['12', '24', '48', '96', '192']}
            showTotal={(total, range) => 
              total > pageSize 
                ? `第 ${range[0]}-${range[1]} 条，共 ${total} 条`
                : `共 ${total} 条`
            }
            hideOnSinglePage={false}
          />
        </div>
      )}

      <Modal
        title="提示"
        open={deleteDialogVisible}
        onOk={confirmDelete}
        onCancel={() => {
          setDeleteDialogVisible(false)
          setDeleteId(null)
        }}
        okText="确定"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        width={300}
        centered
      >
        <span>确定要删除这条记录吗？</span>
      </Modal>
    </div>
  )
}
