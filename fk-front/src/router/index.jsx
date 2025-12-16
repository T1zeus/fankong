import { createBrowserRouter, Navigate } from 'react-router-dom'
import MainLayout from '@/pages/main/MainLayout'
import UploadPhotoPage from '@/pages/upload/UploadPhotoPage'
import PhotoFolderPage from '@/pages/folder/PhotoFolderPage'
import PhotoFolderGalleryPage from '@/pages/folder/PhotoFolderGalleryPage'
import PhotoDetailPage from '@/pages/detail/PhotoDetailPage'
import PhotoTrendPage from '@/pages/trend/PhotoTrendPage'

// 路由配置
export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/folder" replace />
      },
      {
        path: 'upload',
        element: <UploadPhotoPage />
      },
      {
        path: 'folder',
        element: <PhotoFolderPage />
      },
      {
        path: 'gallery',
        element: <Navigate to="/folder" replace />
      },
      {
        path: 'folder-gallery',
        element: <PhotoFolderGalleryPage />
      },
      {
        path: 'detail',
        element: <PhotoDetailPage />
      },
      {
        path: 'trend',
        element: <PhotoTrendPage />
      }
    ]
  }
])
