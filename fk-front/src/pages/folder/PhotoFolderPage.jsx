import { useState, useEffect, useRef, useCallback } from 'react'
import { Pagination, message, Modal, Input } from 'antd'
import { DeleteOutlined, SearchOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { getFolders, deleteFolder } from '@/services/folder'
import './PhotoFolderPage.less'

const folderIcon = '/photos/folder.png'

export default function PhotoFolderPage() {
  const navigate = useNavigate()
  const [folders, setFolders] = useState([])
  const [allFolders, setAllFolders] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [total, setTotal] = useState(0)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false)
  const [folderToDelete, setFolderToDelete] = useState(null)
  const [hoverId, setHoverId] = useState(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const fetchFolders = useCallback(async () => {
    try {
      // 获取所有文件夹用于搜索
      const allRes = await getFolders({ page: 1, page_size: 10000 })
      if (!isMountedRef.current) return
      
      const allFoldersList = allRes.folders || []
      setAllFolders(allFoldersList)
      
      // 如果有搜索关键词，先过滤
      let filteredFolders = allFoldersList
      if (searchKeyword.trim()) {
        filteredFolders = allFoldersList.filter(folder =>
          folder.name.toLowerCase().includes(searchKeyword.toLowerCase())
        )
      }
      
      // 分页处理
      const startIndex = (page - 1) * pageSize
      const endIndex = startIndex + pageSize
      const paginatedFolders = filteredFolders.slice(startIndex, endIndex)
      
      setFolders(paginatedFolders)
      setTotal(filteredFolders.length)
    } catch (error) {
      if (isMountedRef.current) {
        message.error('获取文件夹列表失败')
      }
    }
  }, [page, pageSize, searchKeyword])

  useEffect(() => {
    fetchFolders()
  }, [fetchFolders])

  const handlePageChange = (val) => {
    setPage(val)
  }

  const handlePageSizeChange = (current, size) => {
    setPageSize(size)
    setPage(1) // 改变每页数量时重置到第一页
  }

  const handleSearchChange = (e) => {
    const keyword = e.target.value
    setSearchKeyword(keyword)
    setPage(1) // 搜索时重置到第一页
  }

  const goToFolder = (folder) => {
    navigate(`/folder-gallery?folder=${encodeURIComponent(folder.name)}`)
  }

  const openDeleteDialog = (folder) => {
    setFolderToDelete(folder)
    setDeleteDialogVisible(true)
  }

  const confirmDelete = async () => {
    if (!folderToDelete) return
    try {
      await deleteFolder(folderToDelete.name)
      setDeleteDialogVisible(false)
      setFolderToDelete(null)
      fetchFolders()
    } catch (error) {
      message.error('删除失败')
    }
  }

  return (
    <div className="folder-page">
      <div className="page-header">
        <h1 className="page-title">检测结果</h1>
        <div className="header-actions">
          <Input
            placeholder="搜索日期（如：2024-01-01）"
            prefix={<SearchOutlined />}
            value={searchKeyword}
            onChange={handleSearchChange}
            allowClear
            style={{ width: 250 }}
            size="large"
          />
        </div>
      </div>

      <div className="photo-folder-container">
        {folders.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📁</div>
            <div className="empty-text">
              {searchKeyword ? '未找到匹配的文件夹' : '暂无文件夹'}
            </div>
          </div>
        ) : (
          folders.map((folder) => (
          <div
            key={folder.id}
            className="folder-item"
            tabIndex={0}
            onMouseEnter={() => setHoverId(folder.id)}
            onMouseLeave={() => setHoverId(null)}
          >
            <img
              src={folderIcon}
              alt="Folder"
              className="folder-icon"
              onClick={() => goToFolder(folder)}
              style={{ cursor: 'pointer' }}
            />
            <div className="folder-name">{folder.name}</div>
            <div className="folder-count">检测人数: {folder.count || 0}</div>
            {hoverId === folder.id && (
              <div
                className="delete-btn-bg"
                onClick={(e) => {
                  e.stopPropagation()
                  openDeleteDialog(folder)
                }}
              >
                <DeleteOutlined style={{ fontSize: 22, color: '#888' }} />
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
          setFolderToDelete(null)
        }}
        okText="确定"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        width={300}
        centered
      >
        <span>确定要删除该文件夹下的所有图片吗？</span>
      </Modal>
    </div>
  )
}
