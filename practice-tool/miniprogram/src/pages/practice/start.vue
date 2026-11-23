<template>
  <view>
    <view v-if="loadFailed" class="empty">
      <view>加载失败</view>
      <view class="btn-pri retry" @click="load">点击重试</view>
    </view>
    <view v-else-if="loading" class="empty">
      <view>加载中…</view>
    </view>
    <view v-else>
      <view class="card">
        <view class="title">练习模式</view>
        <view class="sub">全量顺序作答，即时判题看解析</view>
        <view class="btn-pri" @click="start()">开始练习（{{ count }} 题）</view>
      </view>
      <view class="card" v-if="resume">
        <view class="sub">{{ resumeText }}</view>
        <view class="btn-pri" @click="start(resume.recordId)">继续练习</view>
        <view class="btn-gho" @click="start()">重新开始</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import {computed, ref} from 'vue'
import {onLoad, onShow} from '@dcloudio/uni-app'
import {bankDetail} from '../../api/banks'
import {toastError} from '../../api/request'

const bankId = ref(null)
const count = ref(0)
const resume = ref(null)
const loading = ref(true)
const loadFailed = ref(false)
let loaded = false


onLoad((q) => {
  bankId.value = q.bankId
})
onShow(() => {
  if (bankId.value) load()
})

const resumeText = computed(() => {
  const r = resume.value

  return r ? `上次练到第 ${r.current + 1} 题 · 已答 ${r.answeredCount} 题` : ''
})

async function load() {
  loading.value = !loaded
  loadFailed.value = false
  try {
    const d = await bankDetail(bankId.value)
    count.value = d.questionCount || 0
    resume.value = d.resume || null
    loaded = true
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
  }
}


function start(recordId) {
  const suffix = recordId ? `&recordId=${recordId}` : ''
  uni.navigateTo({
    url: `/pages/practice/practice?bankId=${bankId.value}${suffix}`,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.title {
  font-size: 32rpx;
  font-weight: 600;
  margin-bottom: 8rpx;
}

.btn-pri, .btn-gho {
  margin-top: 28rpx;
}

.retry {
  margin: 32rpx 48rpx 0;
}
</style>
