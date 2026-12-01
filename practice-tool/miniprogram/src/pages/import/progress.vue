<template>
  <view>
    <view class="card" v-if="!failed">
      <view class="prog-wrap">
        <progress :percent="progress" stroke-width="8" activeColor="#4f6ef7"/>
        <view class="sub">{{ stageText }} {{ progress }}%</view>
      </view>
      <view class="btn-pri retry" v-if="navFailed" @click="goPreview">查看结果</view>
      <view class="btn-gho" @click="cancel">取消</view>
    </view>
    <view class="card" v-else>
      <view class="fail-title">{{ failTitle }}</view>
      <view class="sub">{{ errorMsg }}</view>
      <view class="btn-pri retry" @click="goBack">重新选择文件</view>
    </view>
  </view>
</template>

<script setup>
import {ref, computed} from 'vue'
import {onLoad, onUnload} from '@dcloudio/uni-app'
import {getTask, cancelTask} from '../../api/parse'
import {toastError} from '../../api/request'


const taskId = ref('')
const status = ref(0)
const stage = ref('QUEUED')
const progress = ref(0)
const errorMsg = ref('')
const navFailed = ref(false)
let timer = null
let misses = 0
let inFlight = false
let stopped = false
let navTries = 0
const MAX_NAV_TRIES = 3

const failed = computed(() => status.value === 3 || status.value === 9)
const failTitle = computed(() => (status.value === 9 ? '已取消' : '解析失败'))
const stageText = computed(() => ({
  QUEUED: '排队中', NORMALIZE: '归一化', SPLIT: '切题中', VALIDATE: '校验中', PREVIEW: '生成预览', DONE: '完成'
}[stage.value] || '解析中'))


onLoad((q) => {
  taskId.value = q.taskId;
  poll();
  startPolling()
})
onUnload(() => {
  stopped = true;
  clearInterval(timer);
  timer = null
})

function startPolling() {
  if (timer) clearInterval(timer)
  timer = setInterval(poll, 1000)
}


function resumePolling() {
  stopped = false
  startPolling()
}

async function poll() {
  if (stopped || inFlight) return
  inFlight = true
  let t = null
  try {
    t = await getTask(taskId.value)
  } catch (e) {
    if (++misses >= 30) {
      stopped = true
      clearInterval(timer)
      uni.showModal({title: '进度获取失败', content: '网络异常，请稍后重试', showCancel: false})
    }
    return
  } finally {
    inFlight = false
  }

  if (stopped) return
  misses = 0
  status.value = t.status;
  stage.value = t.stage;
  progress.value = t.progress
  if (t.status === 2) {
    handleDone()
  } else if (t.status === 3 || t.status === 9) {
    stopped = true
    clearInterval(timer)
    errorMsg.value = t.errorMsg || (t.status === 9 ? '任务已取消' : '未知错误')
  }
}

function handleDone() {
  stopped = true
  clearInterval(timer)
  redirectToPreview()
}

function redirectToPreview() {
  navTries++
  uni.redirectTo({
    url: '/pages/import/preview?taskId=' + taskId.value,

    fail: (err) => {
      toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
      if (navTries < MAX_NAV_TRIES) resumePolling()
      else navFailed.value = true
    }
  })
}

function goPreview() {
  navFailed.value = false
  navTries = 0
  handleDone()
}

async function cancel() {
  try {
    await cancelTask(taskId.value)
  } catch (e) {
    toastError(e)
  }
  stopped = true
  clearInterval(timer)
  uni.switchTab({
    url: '/pages/index/index',
    fail: (err) => {
      toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
      resumePolling()
    }
  })
}

function goBack() {
  uni.redirectTo({
    url: '/pages/import/select',
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.prog-wrap {
  padding: 40rpx 0;
}

.fail-title {
  color: var(--bad);
  font-size: 32rpx;
  margin-bottom: 12rpx;
}

.retry {
  margin-top: 32rpx;
}
</style>
