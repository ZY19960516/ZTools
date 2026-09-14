import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/Home.vue')
    },
    {
      path: '/screenshot',
      name: 'screenshot',
      component: () => import('@/views/Screenshot.vue')
    },
    {
      path: '/super-resolution',
      name: 'super-resolution',
      component: () => import('@/views/SuperResolution.vue')
    },
    {
      path: '/video-download',
      name: 'video-download',
      component: () => import('@/views/VideoDownload.vue')
    },
    {
      path: '/image-compress',
      name: 'image-compress',
      component: () => import('@/views/ImageCompress.vue')
    },
    {
      path: '/watermark-remove',
      name: 'watermark-remove',
      component: () => import('@/views/WatermarkRemove.vue')
    },
    {
      path: '/doc-convert',
      name: 'doc-convert',
      component: () => import('@/views/DocConvert.vue')
    },
    {
      path: '/qrcode',
      name: 'qrcode',
      component: () => import('@/views/QrCode.vue')
    },
    {
      path: '/audio-separation',
      name: 'audio-separation',
      component: () => import('@/views/AudioSeparation.vue')
    },
    {
      path: '/color-tool',
      name: 'color-tool',
      component: () => import('@/views/ColorTool.vue')
    },
    {
      path: '/json-tool',
      name: 'json-tool',
      component: () => import('@/views/JsonTool.vue')
    },
    {
      path: '/stock-watch',
      name: 'stock-watch',
      component: () => import('@/views/StockWatch.vue')
    },
    {
      path: '/stock-float',
      name: 'stock-float',
      component: () => import('@/views/StockFloat.vue')
    },
    {
      path: '/color-pick-overlay',
      name: 'color-pick-overlay',
      component: () => import('@/views/ColorPickOverlay.vue')
    },
    {
      path: '/screenshot-overlay',
      name: 'screenshot-overlay',
      component: () => import('@/views/ScreenshotOverlay.vue')
    },
    {
      path: '/screenshot-pin',
      name: 'screenshot-pin',
      component: () => import('@/views/ScreenshotPin.vue')
    }
  ]
})

export default router
