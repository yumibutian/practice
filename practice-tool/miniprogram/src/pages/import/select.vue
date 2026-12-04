<template>
  <view>
    <view class="card">
      <view class="tip">支持 Excel / CSV / Markdown / JSON / PDF / Word</view>
      <view class="btn-pri" :class="{ 'btn-dis': loading }" @click="chooseLocalFile">选择本地文件</view>
      <view class="btn-gho" :class="{ 'btn-dis': loading }" @click="choose">从微信记录选择</view>
      <view class="sub step" v-if="step">{{ step }}</view>
    </view>
  </view>
</template>

<script setup>
import {ref} from 'vue'
import {sha256} from 'js-sha256'
import {initFile, uploadFile} from '../../api/files'
import {createTask} from '../../api/parse'
import {toastError} from '../../api/request'
import {useImportStore} from '../../stores/import'

const loading = ref(false)
const step = ref('')
const importStore = useImportStore()

const ALLOWED_EXT = ['xlsx', 'xls', 'csv', 'md', 'txt', 'json', 'pdf', 'docx', 'doc']


function choose() {

  if (loading.value) return

  loading.value = true
  uni.chooseMessageFile({
    count: 1,
    extension: ALLOWED_EXT,
    success: (res) => handleFile(res.tempFiles[0]),
    fail: () => {
      loading.value = false
    }
  })
}


function chooseLocalFile() {
  if (loading.value) return
  // #ifdef APP-PLUS
  plus.io.chooseFile({
    filetypes: ALLOWED_EXT,
    multiple: false,
    success: (entry) => {
      const path = entry && (entry.fullPath || entry.path)
      if (!path) {
        toastError({message: '没有拿到文件，请重试'});
        return
      }
      handleFile({path, name: path.split('/').pop() || '', size: 0})
    },
    fail: () => {
    }
  })

  uni.showModal({
    title: '从本地选文件',
    content: '微信小程序不支持直接读取手机本地文件。\n' +
        '请先用「文件传输助手」把文件发给自己，再点「从微信记录选择」。',
    showCancel: false,
    confirmText: '知道了'
  })

}

async function handleFile(file) {

  loading.value = true
  try {
    step.value = '计算文件指纹…'
    const buffer = await readFile(file.path)
    const fileHash = sha256(toBytes(buffer))

    const name = file.name || file.path.split('/').pop() || '未命名文件'
    const ext = (name.includes('.') ? name.split('.').pop() : '').toLowerCase()

    step.value = '校验文件'

    const init = await initFile({
      fileName: name,
      fileSize: buffer.byteLength || file.size || 0,
      fileHash,
      ext
    })
    if (!init.uploaded) {
      step.value = '上传中'
      await uploadFile(file.path, init.fileId)
    }
    step.value = '创建解析任务'
    const task = await createTask({fileId: init.fileId, hintFormat: ext})
    importStore.beginTask(task.taskId)
    uni.redirectTo({
      url: '/pages/import/progress?taskId=' + task.taskId,

      fail: (err) => {
        toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
        step.value = ''
        loading.value = false
      }
    })
  } catch (e) {
    toastError(e)
    step.value = ''
    loading.value = false
  }
}

function readFile(path) {
  return new Promise((resolve, reject) => {
    uni.getFileSystemManager().readFile({
      filePath: path,
      success: (r) => resolve(r && r.data),

      fail: (e) => reject(new Error('读取文件失败：' + ((e && e.errMsg) || '未知错误')))
    })
  })
}


function toBytes(data) {
  if (typeof data === 'string') return data
  if (ArrayBuffer.isView(data)) return data
  if (data && typeof data.byteLength === 'number') return new Uint8Array(data)
  throw new Error('读取文件内容为空，请重新选择文件')
}
</script>

<style scoped>
.tip {
  color: var(--sub);
  font-size: 24rpx;
  margin-bottom: 24rpx;
}

.btn-gho {
  margin-top: 20rpx;
}

.step {
  margin-top: 20rpx;
  text-align: center;
}
</style>
