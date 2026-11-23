<template>
  <view v-if="loadFailed" class="empty">
    <view>加载失败</view>
    <view class="btn-pri retry" @click="load">点击重试</view>
  </view>
  <view v-else-if="loading" class="empty">
    <view>加载中…</view>
  </view>
  <view v-else-if="!hasQuestion" class="empty">
    <view>本次练习暂无题目</view>
  </view>
  <view v-else>
    <view class="nav">
      <text>{{ session.current + 1 }} / {{ session.total }}</text>
      <text class="mark" @click="session.toggleMark(q.questionId)">
        {{ session.markedIds.includes(q.questionId) ? '★' : '☆' }}
      </text>
      <text class="card-btn" @click="sheetVisible = true">答题卡</text>
    </view>
    <scroll-view scroll-y class="body">
      <view class="stem">{{ q.stem }}</view>
      <view v-for="o in q.options || []" :key="o.key"
            class="opt" :class="optClass(o.key)" @click="pick(o.key)">{{ o.key }}. {{ o.text }}
      </view>
      <view v-if="q.type === 'judge'" class="opt" :class="optClass('对')" @click="pick('对')">正确</view>
      <view v-if="q.type === 'judge'" class="opt" :class="optClass('错')" @click="pick('错')">错误</view>
      <view v-if="q.type === 'fill' || q.type === 'essay'">
        <input class="fill-input" v-model="fillText" placeholder="输入答案" :disabled="isJudged(q.questionId)"/>
      </view>
      <view v-if="isJudged(q.questionId)" class="judge-result" :class="isCorrect(q.questionId) ? 'ok' : 'bad'">
        <view>{{ isCorrect(q.questionId) ? '✓ 回答正确' : '✗ 回答错误' }}　正确答案：{{ answerText }}</view>
        <view class="sub" v-if="q.analysis">解析：{{ q.analysis }}</view>
      </view>
    </scroll-view>
    <view class="footer">
      <view class="btn-gho half" @click="prev" :class="{ 'btn-dis': session.current === 0 }">上一题</view>
      <view class="btn-pri half" @click="onMain">{{ mainLabel }}</view>
    </view>
    <AnswerSheet :visible="sheetVisible" :questions="session.questionList" :current="session.current"
                 :answers="session.answers" :marked-ids="session.markedIds"
                 @close="sheetVisible = false" @goto="goto" @submit="finish"/>
  </view>
</template>

<script setup>
import {ref, computed} from 'vue'
import {onLoad, onUnload, onHide} from '@dcloudio/uni-app'
import AnswerSheet from '../../components/answer-sheet.vue'
import {startPractice, submitPractice, interruptPractice} from '../../api/practice'
import {toastError} from '../../api/request'
import {useSessionStore} from '../../stores/session'
import {buildProgress, planRestore, progressFingerprint} from '../../utils/practice-progress'

const session = useSessionStore()
const sheetVisible = ref(false)
const fillText = ref('')
const loading = ref(true)
const loadFailed = ref(false)

const judged = ref({})

const CONFIRM_TYPES = ['multiple', 'fill', 'essay']

const AUTO_NEXT_MS = 600
let bankId = null
let resumeRecordId = null
let practiceScope = ''
let lastFingerprint = ''
let autoNextTimer = null
let enterAt = Date.now()
let durationRecorded = false
let submitted = false
let loadInFlight = false

const EMPTY_Q = {questionId: 0, type: '', stem: '', options: [], answers: [], analysis: ''}
const q = computed(() => session.currentQuestion || EMPTY_Q)
const hasQuestion = computed(() => !!session.currentQuestion)
const isLast = computed(() => session.current === session.total - 1)

function hasDraft() {
  const cur = session.currentQuestion
  if (!cur) return false
  if (cur.type === 'fill' || cur.type === 'essay') return fillText.value.trim() !== ''
  return (session.answers[cur.questionId] || []).length > 0
}


const mainLabel = computed(() => {
  const cur = q.value
  if (!isJudged(cur.questionId) && CONFIRM_TYPES.includes(cur.type) && hasDraft()) return '确定'
  return isLast.value ? '查看报告' : '下一题'
})


const answerText = computed(() => {
  const cur = q.value
  const arr = cur.answers || []
  if (cur.type !== 'judge') return arr.join('、')
  const hit = ['对', '错'].filter((w) => session.isCorrectLocal(cur.questionId, [w]))
  return hit.length === 1 ? hit[0] : arr.join('、')
})

onLoad((opts) => {
  bankId = opts.bankId
  resumeRecordId = opts.recordId || null

  practiceScope = opts.scope || ''
  load()
})

onHide(persist)
onUnload(() => {
  cancelAutoNext()
  persist()
})

async function load() {

  if (loadInFlight) return
  loadInFlight = true
  loading.value = true
  loadFailed.value = false
  try {
    const payload = {bankId: Number(bankId), mode: 'practice'}

    if (practiceScope === 'WRONG') {
      payload.config = {scope: 'WRONG'}
    } else if (resumeRecordId) {

      payload.recordId = Number(resumeRecordId)
    }
    const resp = await startPractice(payload)
    session.startSession(resp)
    judged.value = {}

    const plan = planRestore(resp.progress, session.questionList)
    if (plan) {
      session.restore(plan)
      judged.value = {...plan.judged}
      if (plan.dropped > 0) {
        console.warn(`[practice] 断点恢复了 ${Object.keys(plan.answers).length} 题，丢弃 ${plan.dropped} 条失效作答`)
      }
    }
    syncFill()
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
    loadInFlight = false
  }
}


function syncFill() {
  fillText.value = (session.answers[q.value.questionId] || []).join(' ') || ''
  enterAt = Date.now()
  durationRecorded = false
}

function isJudged(qid) {
  return judged.value[qid] !== undefined
}

function isCorrect(qid) {
  return judged.value[qid] === true
}


function isRightKey(qid, key) {
  const cur = session.currentQuestion
  if (!cur) return false
  if (cur.type === 'judge') return session.isCorrectLocal(qid, [key])
  const norm = (x) => String(x).trim().toLowerCase()
  return (cur.answers || []).some((a) => norm(a) === norm(key))
}

function optClass(key) {
  const qid = q.value.questionId
  const picked = (session.answers[qid] || []).includes(key)
  if (!isJudged(qid)) return picked ? 'picked' : ''
  if (isRightKey(qid, key)) return 'right'
  return picked ? 'wrong' : ''
}

function isMultiple() {
  return q.value.type === 'multiple'
}

function pick(key) {
  const cur = q.value
  const qid = cur.questionId
  if (isJudged(qid)) return
  let ans = session.answers[qid] ? [...session.answers[qid]] : []
  if (isMultiple()) {

    ans = ans.includes(key) ? ans.filter((x) => x !== key) : [...ans, key]
  } else {
    ans = [key]
  }
  session.answer(qid, ans)
  if (!CONFIRM_TYPES.includes(cur.type)) judge()
}

function commitFill() {
  const cur = session.currentQuestion
  if (!cur) return
  if (cur.type !== 'fill' && cur.type !== 'essay') return
  const text = fillText.value.trim()
  session.answer(cur.questionId, text ? [text] : [])
}


function judge() {
  const cur = session.currentQuestion
  if (!cur) return
  commitFill()
  const ans = session.answers[cur.questionId]
  if (!ans || ans.length === 0) {
    uni.showToast({title: '请先作答', icon: 'none'})
    return
  }
  const ok = session.isCorrectLocal(cur.questionId, ans)
  judged.value[cur.questionId] = ok
  persist()
  if (ok) scheduleNext()
}


function persist() {
  if (submitted || !session.recordId) return
  const progress = buildProgress({
    current: session.current,
    answers: session.answers,
    durations: session.durations,
    marked: session.markedIds,
    judged: judged.value
  })
  const fingerprint = progressFingerprint(progress)
  if (fingerprint === lastFingerprint) return
  lastFingerprint = fingerprint
  interruptPractice(session.recordId, progress).catch(() => {
  })
}


function cancelAutoNext() {
  if (autoNextTimer === null) return
  clearTimeout(autoNextTimer)
  autoNextTimer = null
}

function scheduleNext() {
  cancelAutoNext()
  autoNextTimer = setTimeout(() => {
    autoNextTimer = null
    if (isLast.value) finish()
    else goNext()
  }, AUTO_NEXT_MS)
}

function recordDuration() {
  if (durationRecorded) return
  session.setDuration(q.value.questionId, Math.max(0, Date.now() - enterAt))
  durationRecorded = true
}

function prev() {
  if (session.current === 0) return
  cancelAutoNext()
  commitFill()
  recordDuration()
  session.goto(session.current - 1)
  syncFill()
  persist()
}

function goNext() {
  cancelAutoNext()
  commitFill()
  recordDuration()
  session.goto(session.current + 1)
  syncFill()
  persist()
}

function goto(i) {
  sheetVisible.value = false
  cancelAutoNext()
  if (i === session.current) return
  commitFill()
  recordDuration()
  session.goto(i)
  syncFill()
  persist()
}

function onMain() {
  const cur = q.value
  if (!isJudged(cur.questionId) && CONFIRM_TYPES.includes(cur.type) && hasDraft()) return judge()
  if (isLast.value) return finish()
  goNext()
}

async function finish() {

  cancelAutoNext()

  commitFill()
  recordDuration()
  if (submitted) return goResult()
  uni.showModal({
    title: '完成练习', content: `已答 ${session.answeredCount}/${session.total} 题，确认完成练习？`,

    success: async (r) => {
      if (!r.confirm) return
      try {
        await submitPractice(session.recordId, session.buildSubmitPayload())
        submitted = true
        goResult()
      } catch (e) {

        if (e && e.code === 'PRACTICE_ALREADY_SUBMITTED') {
          submitted = true
          return goResult()
        }
        toastError(e)
      }
    }
  })
}

function goResult() {
  uni.redirectTo({
    url: '/pages/practice/result?recordId=' + session.recordId,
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

.mark {
  font-size: 36rpx;
  color: var(--warn);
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

.opt.right {
  border-color: var(--ok);
  background: #e6f7f0;
}

.opt.wrong {
  border-color: var(--bad);
  background: #fdecec;
}

.fill-input {
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
}

.judge-result {
  padding: 20rpx;
  border-radius: 12rpx;
  margin-top: 16rpx;
}

.judge-result.ok {
  background: #e6f7f0;
  color: var(--ok);
}

.judge-result.bad {
  background: #fdecec;
  color: var(--bad);
}

.footer {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 24rpx;
}

.half {
  flex: 1;
}

.retry {
  margin: 32rpx 48rpx 0;
}
</style>
