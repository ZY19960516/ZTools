<template>
  <div class="home">
    <div class="home-header">
      <h1>媒体工具箱</h1>
      <p>私人媒体工具箱 - 视频与图片处理</p>
    </div>
    <div class="tool-grid">
      <div
        v-for="tool in tools"
        :key="tool.route"
        class="tool-card"
        @click="router.push(tool.route)"
      >
        <el-icon :size="48" :color="tool.color">
          <component :is="tool.icon" />
        </el-icon>
        <h3>{{ tool.name }}</h3>
        <p>{{ tool.description }}</p>
        <div class="tool-shortcut" v-if="tool.shortcut">
          <el-tag size="small" type="info">{{ tool.shortcut }}</el-tag>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

const tools = [
  {
    name: 'JSON 工具',
    description: '格式化、校验、压缩、转义互转，虚拟滚动渲染超大 JSON 不卡死',
    icon: 'DataLine',
    color: '#2f9e44',
    route: '/json-tool',
    shortcut: ''
  },
  {
    name: '股票自选',
    description: '自选股实时行情，桌面悬浮窗显示价格和涨跌幅',
    icon: 'TrendCharts',
    color: '#fa541c',
    route: '/stock-watch',
    shortcut: ''
  },
  {
    name: '截图工具',
    description: '快捷键截图，支持标注、文字提取、翻译、固定到桌面',
    icon: 'Camera',
    color: '#409eff',
    route: '/screenshot',
    shortcut: 'Ctrl+Shift+A'
  },
  {
    name: '图片压缩',
    description: '批量压缩图片，支持多种格式和质量调节',
    icon: 'Box',
    color: '#f56c6c',
    route: '/image-compress',
    shortcut: ''
  },
  {
    name: '去水印',
    description: '图片/视频去水印，框选区域自动填充修复',
    icon: 'MagicStick',
    color: '#909399',
    route: '/watermark-remove',
    shortcut: ''
  },
  {
    name: '文档转换',
    description: '图片转PDF、PDF转图片、PDF转Word',
    icon: 'Document',
    color: '#8e44ad',
    route: '/doc-convert',
    shortcut: ''
  },
  {
    name: '二维码生成',
    description: '输入网址或文本生成二维码，支持 Logo、容错和尺寸调节',
    icon: 'Grid',
    color: '#13c2c2',
    route: '/qrcode',
    shortcut: ''
  },
  {
    name: '颜色工具',
    description: '拾色器、HEX/RGB/HSL 格式转换、调色板生成',
    icon: 'Brush',
    color: '#722ed1',
    route: '/color-tool',
    shortcut: ''
  },
  {
    name: '超分辨率',
    description: '视频/图片超分辨率放大、补帧，支持多种人工智能模型和编码器',
    icon: 'PictureFilled',
    color: '#67c23a',
    route: '/super-resolution',
    shortcut: ''
  },
  {
    name: '人声分离',
    description: 'ffmpeg 人声/伴奏分离（karaoke 中置消除），支持音频与视频',
    icon: 'Headset',
    color: '#eb2f96',
    route: '/audio-separation',
    shortcut: ''
  },
  {
    name: '视频下载',
    description: '输入网址抓取视频，支持多种网站和清晰度选择',
    icon: 'Download',
    color: '#e6a23c',
    route: '/video-download',
    shortcut: ''
  }
]
</script>

<style scoped lang="scss">
.home {
  height: 100%;
  padding: 40px;
  overflow-y: auto;

  .home-header {
    text-align: center;
    margin-bottom: 48px;

    h1 {
      font-size: 32px;
      font-weight: 600;
      color: #303133;
      margin-bottom: 8px;
    }

    p {
      font-size: 14px;
      color: #909399;
    }
  }

  .tool-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .tool-card {
    background: #fff;
    border-radius: 12px;
    padding: 32px 24px;
    text-align: center;
    cursor: pointer;
    transition: all 0.3s ease;
    border: 1px solid #ebeef5;

    &:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      border-color: #409eff;
    }

    h3 {
      margin: 16px 0 8px;
      font-size: 18px;
      font-weight: 500;
    }

    p {
      font-size: 13px;
      color: #909399;
      line-height: 1.5;
    }

    .tool-shortcut {
      margin-top: 12px;
    }
  }
}
</style>
