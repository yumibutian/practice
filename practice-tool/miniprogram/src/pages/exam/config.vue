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
        <view class="row">
          <text>范围</text>
          <picker :range="scopes" :value="scopeIdx" @change="onScopeChange">
            <view class="picker">{{ scopes[scopeIdx] }}</view>
          </picker>
        </view>
        <view class="count-box">
          <view class="count-head">
            <text>抽题数量</text>
            <text class="count-hint" v-if="isRandomScope">按题型比例抽取</text>
          </view>
          <view class="chips">
            <view v-for="n in presetCounts" :key="n"
                  class="chip" :class="{ 'chip-on': isPresetOn(n), 'chip-dis': isWrongScope }"
                  @click="setCount(n)">{{ n }}
            </view>
          </view>
          <input class="num" type="number" v-model="questionCount" placeholder="自定义 1 ~ 500"/>
          <view class="hint">{{ countHint }}</view>
        </view>
        <view class="row">
          <text>时长（分钟，留空不限时）</text>
          <input class="num" type="number" v-model="durationMinutes" placeholder="不限时"/>
        </view>
        <view class="row">
          <text>计分</text>
          <picker :range="scorings" :value="scoringIdx" @change="scoringIdx = $event.detail.value">
            <view class="picker">{{ scorings[scoringIdx] }}</view>
          </picker>
        </view>
        <view class="row" v-if="scoringIdx === 0">
          <text>每题分值</text>
          <input class="num" type="number" v-model="equalScore"/>
        </view>
      </view>
      <view class="btn-pri begin" :class="{ 'btn-dis': starting }" @click="begin">开始考试（{{ startCount }} 题）</view>
    </view>
  </view>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {onLoad, onShow} from '@dcloudio/uni-app'
import {bankDetail} from '../../api/banks'
import {toastError} from '../../api/request'

const bankId = ref(null)
const bankCount = ref(0)
const scopes = ['全部题目', '随机抽题', '错题重练']
const SCOPE_ALL = 0
const SCOPE_RANDOM = 1
const SCOPE_WRONG = 2
const scopeIdx = ref(SCOPE_ALL)
const questionCount = ref('')
const durationMinutes = ref('')
const scorings = ['每题等分', '按题型计分']
const scoringIdx = ref(1)
const equalScore = ref(2)
const starting = ref(false)
const loading = ref(true)
const loadFailed = ref(false)
const typeScores = ref(null)

const PRESET_POOL = [10, 20, 30, 50, 100]

onLoad((q) => {
  bankId.value = q.bankId;
  load()
})

onShow(() => {
  starting.value = false
})

const isRandomScope = computed(() => scopeIdx.value === SCOPE_RANDOM)
const isWrongScope = computed(() => scopeIdx.value === SCOPE_WRONG)

const presetCounts = computed(() => {
  const total = bankCount.value
  if (total <= 0) return []
  const hit = PRESET_POOL.filter((n) => n <= total)
  return hit.length > 0 ? hit : [total]
})

function isPresetOn(n) {
  return String(questionCount.value) === String(n)
}

function onScopeChange(e) {
  const raw = e && e.detail ? Number(e.detail.value) : NaN
  scopeIdx.value = Number.isInteger(raw) && raw >= 0 && raw < scopes.length ? raw : SCOPE_ALL
}

function setCount(n) {
  if (isWrongScope.value) return
  questionCount.value = n
  if (scopeIdx.value === SCOPE_ALL) scopeIdx.value = SCOPE_RANDOM
}

watch(questionCount, (v) => {
  if (scopeIdx.value !== SCOPE_ALL) return
  const n = parseOptionalInt(v)
  if (n !== null && !Number.isNaN(n) && n >= 1) scopeIdx.value = SCOPE_RANDOM
})


const countHint = computed(() => {
  if (isWrongScope.value) return '错题重练为全部错题，数量不生效'
  const n = parseOptionalInt(questionCount.value)
  const valid = n !== null && !Number.isNaN(n) && n >= 1 && n <= 500
  if (isRandomScope.value) {
    if (!valid) return '请填入 1 ~ 500 的抽题数量'
    if (bankCount.value > 0 && n > bankCount.value) {
      return `题库共 ${bankCount.value} 题，超出部分按全部抽取`
    }
    return `从 ${bankCount.value} 题中按题型比例随机抽取`
  }
  return `填入数量或点上方数字，即从 ${bankCount.value} 题中按比例随机抽取`
})

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    const d = await bankDetail(bankId.value)
    bankCount.value = d.questionCount || 0
    const c = d.examConfig
    if (c) {
      scopeIdx.value = Math.max(0, ['ALL', 'RANDOM', 'WRONG'].indexOf(c.scope))
      questionCount.value = c.questionCount == null ? '' : c.questionCount
      durationMinutes.value = c.durationMinutes == null ? '' : c.durationMinutes
      scoringIdx.value = c.scoring === 'EQUAL' ? 0 : 1
      equalScore.value = c.equalScore == null ? 2 : c.equalScore
      typeScores.value = c.typeScores == null ? null : c.typeScores
    }
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
  }
}

function parseOptionalInt(v) {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isInteger(n) ? n : NaN
}


const startCount = computed(() => {
  if (isRandomScope.value) {
    const n = parseOptionalInt(questionCount.value)
    if (n !== null && !Number.isNaN(n) && n >= 1 && n <= 500) {
      return bankCount.value > 0 ? Math.min(n, bankCount.value) : n
    }
  }
  return bankCount.value
})

function begin() {
  if (starting.value) return   // 防连点：成功跳转前 starting 一直为 true（裁决 3）
  const duration = parseOptionalInt(durationMinutes.value)
  if (duration !== null && (Number.isNaN(duration) || duration < 1 || duration > 600)) {
    return toastError({message: '考试时长需在 1 ~ 600 分钟之间，或留空不限时'})
  }
  const qCount = parseOptionalInt(questionCount.value)
  if (isRandomScope.value && (qCount === null || Number.isNaN(qCount) || qCount < 1 || qCount > 500)) {
    return toastError({message: '随机抽题数量需在 1 ~ 500 之间'})
  }
  const eq = parseOptionalInt(equalScore.value)
  if (scoringIdx.value === 0 && (eq === null || Number.isNaN(eq) || eq < 1 || eq > 10)) {
    return toastError({message: '每题分值需在 1 ~ 10 分之间'})
  }

  const config = {
    scope: ['ALL', 'RANDOM', 'WRONG'][scopeIdx.value],
    questionCount: isRandomScope.value ? qCount : null,
    durationMinutes: duration,
    scoring: scoringIdx.value === 0 ? 'EQUAL' : 'BY_TYPE',
    equalScore: eq === null || Number.isNaN(eq) ? 2 : eq,

    typeScores: typeScores.value
  }
  starting.value = true
  uni.navigateTo({
    url: `/pages/exam/exam?bankId=${bankId.value}&config=${encodeURIComponent(JSON.stringify(config))}`,
    fail: (err) => {
      starting.value = false
      toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
    }
  })
}
</script>

<style scoped>
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--line);
}

.picker {
  color: var(--pri);
}

.num {
  width: 160rpx;
  text-align: right;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  padding: 8rpx 16rpx;
}

.begin {
  margin: 32rpx 24rpx;
}

.retry {
  margin: 32rpx 48rpx 0;
}

.count-box {
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--line);
}

.count-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.count-hint {
  color: var(--pri);
  font-size: 24rpx;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin: 16rpx 0;
}

.chip {
  min-width: 88rpx;
  text-align: center;
  padding: 10rpx 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink);
}

.chip-on {
  border-color: var(--pri);
  color: var(--pri);
  background: var(--pri-dim);
}

.chip-dis {
  color: var(--sub);
}

.hint {
  color: var(--sub);
  font-size: 24rpx;
  margin-top: 8rpx;
}
</style>
