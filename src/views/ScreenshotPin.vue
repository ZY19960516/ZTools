<template>
  <div class="pin-window" @mousedown="startDrag">
    <img v-if="imageData" :src="imageData" class="pin-image" draggable="false" />
    <div class="pin-close" @click="closePin">
      <el-icon><Close /></el-icon>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const imageData = ref('')

onMounted(() => {
  window.electronAPI.screenshot.onSetImage((data: string) => {
    imageData.value = data
  })
})

function closePin() {
  window.close()
}

function startDrag() {
  // Electron 中的窗口拖动通过 CSS -webkit-app-region: drag 实现
}
</script>

<style scoped lang="scss">
.pin-window {
  position: relative;
  width: 100%;
  height: 100%;
  -webkit-app-region: drag;
  user-select: none;

  .pin-image {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .pin-close {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 50%;
    color: #fff;
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.2s;
    -webkit-app-region: no-drag;
  }

  &:hover .pin-close {
    opacity: 1;
  }
}
</style>
