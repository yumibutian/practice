<template>
  <view v-if="loadFailed" class="empty">
    <view>加载失败</view>
    <view class="btn-pri retry" @click="load">点击重试</view>
  </view>
  <view v-else-if="loading" class="empty">
    <view>加载中…</view>
  </view>
  <view v-else-if="!hasQuestion" class="empty">
    <view>本次考试暂无题目</view>
  </view>
  <view v-else>
    <view class="nav">
      <text>{{ session.current + 1 }} / {{ session.total }}</text>
      <text v-if="timeUpFailed" class="clock danger">时间已到，交卷失败</text>
      <text v-else-if="timed" class="clock" :class="{ danger: remainSec < 300 }">⏱ {{ remainText }}</text>
      <text v-if="!timeUpFailed" class="card-btn" @click="sheetVisible = true">答题卡</text>
    </view>
    <scroll-view scroll-y class="body">
      <view class="stem">{{ q.stem }}</view>
      <view v-for="o in q.options || []" :key="o.key" class="opt" :class="optClass(o.key)" @click="pick(o.key)">
        {{ o.key }}. {{ o.text }}
      </view>
      <view v-if="q.type === 'judge'" class="opt" :class="optClass('对')" @click="pick('对')">正确</view>
      <view v-if="q.type === 'judge'" class="opt" :class="optClass('错')" @click="pick('错')">错误</view>
      <view v-if="q.type === 'fill' || q.type === 'essay'">
        <input class="fill-input" v-model="fillText" placeholder="输入答案" :disabled="timeUpFailed"/>
      </view>
    </scroll-view>
    <view class="footer">
      <view v-if="timeUpFailed" class="btn-pri full" @click="retrySubmit">重新交卷</view>
      <view v-else class="btn-gho half" :class="{ 'btn-dis': session.current === 0 }" @click="prev">上一题</view>
      <view v-if="!timeUpFailed" class="btn-pri half" @click="onMain">{{ isLast ? '交卷' : '下一题' }}</view>
    </view>
    <ExamSheet :visible="sheetVisible" :questions="session.questionList" :current="session.current"
               :answers="session.answers" @close="sheetVisible = false" @goto="goto" @submit="finish"/>
  </view>
</template>

<script setup>
import {ref, computed} from 'vue'
import {onLoad, onUnload} from '@dcloudio/uni-app'
import ExamSheet from '../../components/exam-sheet.vue'
import {startPractice, submitPractice} from '../../api/practice'
import {toastError} from '../../api/request'
import {useSessionStore} from '../../stores/session'

const session = useSessionStore()
const sheetVisible = ref(false)
const fillText = ref('')

const remainSec = ref(0)

const timed = ref(false)
const loading = ref(true)
const loadFailed = ref(false)

const timeUpFailed = ref(false)


let clockTimer = null
let clockDeadline = 0
let clockOffset = 0
let autoFired = false
let submitted = false
let submitting = false
let enterAt = Date.now()
let durationRecorded = false
let bankId = null
let configStr = ''
let loadInFlight = false


const EMPTY_Q = {questionId: 0, type: '', stem: '', options: []}
const q = computed(() => session.currentQuestion || EMPTY_Q)
const hasQuestion = computed(() => !!session.currentQuestion)
const isLast = computed(() => session.current === session.total - 1)
const remainText = computed(() => {
  const m = Math.floor(remainSec.value / 60)
  return `${String(m).padStart(2, '0')}:${String(remainSec.value % 60).padStart(2, '0')}`
})

onLoad((opts) => {
  bankId = opts.bankId;
  configStr = opts.config || '';
  load()
})
onUnload(() => stopClock())

async function load() {

  if (loadInFlight) return
  loadInFlight = true
  loading.value = true
  loadFailed.value = false
  stopClock()
  timed.value = false
  remainSec.value = 0
  autoFired = false
  submitted = false
  submitting = false
  timeUpFailed.value = false
  try {
    const config = configStr ? JSON.parse(decodeURIComponent(configStr)) : undefined
    const resp = await startPractice({bankId: Number(bankId), mode: 'exam', config})
    session.startSession(resp)
    syncFill()
    startClock(resp)
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
    loadInFlight = false
  }
}


function startClock(resp) {

  stopClock()
  if (!resp.deadlineAt || !resp.serverTime) return
  clockDeadline = new Date(resp.deadlineAt).getTime()
  clockOffset = new Date(resp.serverTime).getTime() - Date.now()
  timed.value = true
  tickClock()
  if (remainSec.value > 0) clockTimer = setInterval(tickClock, 1000)
}


function tickClock() {
  remainSec.value = Math.max(0, Math.floor((clockDeadline - Date.now() - clockOffset) / 1000))
  if (remainSec.value > 0) return
  stopClock()
  if (autoFired) return
  autoFired = true
  finish(true)
}

function stopClock() {
  if (clockTimer !== null) {
    clearInterval(clockTimer);
    clockTimer = null
  }
}


function syncFill() {
  fillText.value = (session.answers[q.value.questionId] || []).join(' ') || ''
  enterAt = Date.now()
  durationRecorded = false
}

function optClass(key) {
  return (session.answers[q.value.questionId] || []).includes(key) ? 'picked' : ''
}

function pick(key) {
  if (timeUpFailed.value) return   // 阻断态禁止作答（审查 I2）：时间已到，不能靠继续点选刷分
  const qid = q.value.questionId
  let ans = session.answers[qid] ? [...session.answers[qid]] : []
  if (q.value.type === 'multiple') {

    ans = ans.includes(key) ? ans.filter((x) => x !== key) : [...ans, key]
  } else {
    ans = [key]
  }
  session.answer(qid, ans)
}

function commitFill() {
  const cur = session.currentQuestion
  if (!cur) return
  if (cur.type !== 'fill' && cur.type !== 'essay') return
  const text = fillText.value.trim()
  session.answer(cur.questionId, text ? [text] : [])
}

function recordDuration() {
  if (durationRecorded) return
  session.setDuration(q.value.questionId, Math.max(0, Date.now() - enterAt))
  durationRecorded = true
}

function prev() {
  if (session.current === 0) return
  commitFill()
  recordDuration()
  session.goto(session.current - 1)
  syncFill()
}

function goNext() {
  commitFill()
  recordDuration()
  session.goto(session.current + 1)
  syncFill()
}

function goto(i) {
  sheetVisible.value = false
  if (i === session.current) return
  commitFill()
  recordDuration()
  session.goto(i)
  syncFill()
}

function onMain() {
  if (isLast.value) return finish()
  goNext()
}


function finish(auto) {

  commitFill()
  recordDuration()
  if (submitted) return goResult()
  if (auto) return doSubmit()
  uni.showModal({
    title: '交卷', content: `已答 ${session.answeredCount}/${session.total} 题，确认交卷？`,
    success: async (r) => {
      if (r.confirm) await doSubmit()
    },
    fail: (err) => toastError({message: (err && err.errMsg) || '操作失败，请重试'})
  })
}


function enterTimeUpFailed() {
  if (timeUpFailed.value) return
  timeUpFailed.value = true
  stopClock()
  sheetVisible.value = false
}


function retrySubmit() {
  finish(true)
}


function settleSubmitted() {
  submitted = true
  timeUpFailed.value = false
  stopClock()
  timed.value = false
  goResult()
}


async function doSubmit() {
  if (submitted || submitting) return
  submitting = true
  try {
    await submitPractice(session.recordId, session.buildSubmitPayload())
    settleSubmitted()
  } catch (e) {

    if (e && e.code === 'PRACTICE_ALREADY_SUBMITTED') return settleSubmitted()

    if (timed.value && remainSec.value <= 0) enterTimeUpFailed()
    toastError(e)
  } finally {
    submitting = false
  }
}

function goResult() {
  uni.redirectTo({
    url: '/pages/exam/result?recordId=' + session.recordId,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx;
}

.clock {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.clock.danger {
  color: var(--bad);
}

.card-btn {
  color: var(--pri);
}

.body {
  height: calc(100vh - 260rpx);
  padding: 0 24rpx;
}

.stem {
  margin-bottom: 24rpx;
}

.opt {
  padding: 22rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}

.opt.picked {
  border-color: var(--pri);
  background: var(--pri-dim);
}

.fill-input {
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  padding: 20rpx;
}

.footer {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 24rpx;
}

.half {
  flex: 1;
}

.full {
  flex: 1;
}

.retry {
  margin: 32rpx 48rpx 0;
}
</style>
