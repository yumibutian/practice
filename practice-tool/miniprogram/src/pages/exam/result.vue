<template>

  <view v-if="loadFailed" class="empty">
    <view>{{ failText }}</view>
    <view class="btn-pri retry" @click="load">点击重试</view>
    <view class="btn-gho back-empty" @click="goHome">返回题库</view>
  </view>
  <view v-else-if="loading" class="empty">
    <view>加载中…</view>
  </view>
  <view v-else>

    <view class="card head">
      <view class="score">{{ report.score || 0 }}
        <text class="full">/{{ report.fullScore || 0 }} 分</text>
      </view>
      <view class="sub">得分率 {{ scoreRateText }} · 正确率 {{ report.correctRate || 0 }}%</view>
      <view class="sub">答对 {{ report.correct || 0 }}/{{ report.total || 0 }} 题 · {{ timeText }}</view>
    </view>
    <view class="sec-title">分题型明细</view>
    <view class="card" v-for="t in report.byType || []" :key="t.type">
      <view class="type-row">
        <text class="tag">{{ typeLabel(t.type) }}</text>
        <text class="qty">{{ t.correctCount }}/{{ t.totalCount }} 题</text>
        <text class="val">{{ t.score }}/{{ t.fullScore }} 分</text>
      </view>
    </view>
    <view class="sec-title">错题复盘（{{ (report.wrongItems || []).length }}）</view>
    <view class="card" v-for="w in report.wrongItems || []" :key="w.questionId">
      <view class="stem">{{ w.stem }}</view>
      <view class="sub">你的答案：{{ (w.userAnswer || []).join('、') || '未作答' }}</view>
      <view class="sub ok-text">正确答案：{{ (w.correctAnswer || []).join('、') }}</view>
      <view class="sub" v-if="w.analysis">解析：{{ w.analysis }}</view>
    </view>
    <view class="btn-pri back" @click="goHome">返回题库</view>
  </view>
</template>

<script setup>
import {ref, computed} from 'vue'
import {onLoad} from '@dcloudio/uni-app'
import {getReport} from '../../api/report'
import {toastError} from '../../api/request'
import {typeLabel} from '../../utils/question-type'


const report = ref({})
const loading = ref(true)
const loadFailed = ref(false)
const failText = ref('加载失败')
let recordId = null

onLoad((q) => {
  recordId = q.recordId;
  load()
})

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    report.value = (await getReport(recordId)) || {}
  } catch (e) {
    loadFailed.value = true
    failText.value = e && e.code === 'CONFLICT' ? '本次考试尚未交卷' : '加载失败'
    toastError(e)
  } finally {
    loading.value = false
  }
}


const timeText = computed(() => {
  const s = report.value.timeUsedSec
  if (!s) return '用时 -'
  return `用时 ${Math.floor(s / 60)} 分 ${s % 60} 秒`
})

const scoreRateText = computed(() => {
  const r = report.value.scoreRate
  return r == null ? '-' : `${r}%`
})


function goHome() {
  uni.switchTab({
    url: '/pages/index/index',
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.head {
  text-align: center;
}

.score {
  font-size: 88rpx;
  font-weight: 700;
  color: var(--pri);
}

.full {
  font-size: 36rpx;
  color: var(--sub);
}

.type-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.qty {
  color: var(--sub);
}

.val {
  font-weight: 600;
}

.sec-title {
  margin: 32rpx 24rpx 0;
  font-weight: 600;
}

.ok-text {
  color: var(--ok);
}

.back {
  margin: 32rpx 24rpx;
}

.retry {
  margin: 32rpx 48rpx 0;
}

.back-empty {
  margin: 24rpx 48rpx 0;
}
</style>
