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
      <view class="warn-bar" v-if="globalWarnings.length">
        <view v-for="(w, i) in globalWarnings" :key="i" class="sub">⚠ {{ w.message }}</view>
      </view>
      <scroll-view scroll-y class="q-list" @scrolltolower="onScrollToLower">
        <view v-for="q in list" :key="q.index" class="card qcard"
              :class="{ excluded: store.excluded.has(q.index) }">
          <view class="q-head">
            <text class="tag">#{{ q.index }} {{ typeLabel(q.type) }}</text>
            <text class="tag fixed" v-if="!!store.overrides.get(q.index)">已修正</text>
            <text class="link" @click="edit(q)">修正</text>
            <text class="link danger" @click="toggleExclude(q.index)">
              {{ store.excluded.has(q.index) ? '恢复' : '剔除' }}
            </text>
          </view>
          <view class="stem">{{ (store.overrides.get(q.index) || {}).stem || q.stem }}</view>
          <view v-for="o in q.options" :key="o.key" class="sub opt">{{ o.key }}. {{ o.text }}</view>
          <view class="sub ans">
            答案：{{ ((store.overrides.get(q.index) || {}).answers || q.answers || []).join('') || '未识别' }}
          </view>
        </view>
        <view class="sub list-foot" v-if="moreState === 'loading'">加载更多…</view>
        <view class="sub list-foot" v-else-if="moreState === 'noMore'">没有更多了</view>
        <view class="sub list-foot link" v-else-if="moreState === 'failed'" @click="retryMore">加载失败，点击重试</view>
      </scroll-view>
      <view class="footer">
        <input v-if="!committed" class="name-input" v-model="bankName" placeholder="题库名称"/>
        <view v-else class="sub done-hint">已入库，本页已冻结</view>
        <view class="btn-pri commit" :class="{ 'btn-dis': committing || committed }" @click="commit">
          {{ committed ? '返回题库' : `入库（${totalQuestions - store.excluded.size} 题）` }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import {ref} from 'vue'
import {onLoad, onUnload} from '@dcloudio/uni-app'
import {getTask, getTaskPreview, commitTask, patchQuestion} from '../../api/parse'
import {toastError} from '../../api/request'
import {useImportStore} from '../../stores/import'
import {typeLabel} from '../../utils/question-type'

const store = useImportStore()

const list = ref([])
const globalWarnings = ref([])
const bankName = ref('')
const committing = ref(false)
const loading = ref(true)
const loadFailed = ref(false)
const committed = ref(false)

const moreState = ref('idle')

const totalQuestions = ref(0)
const PAGE_SIZE = 50
const seenIdx = new Set()
let nextPage = 0
let taskId = null
let homeTimer = null

onLoad((q) => {
  taskId = q.taskId;
  load()
})

onUnload(() => {
  if (homeTimer) {
    clearTimeout(homeTimer);
    homeTimer = null
  }
})

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    const t = await getTask(taskId)
    globalWarnings.value = Array.isArray(t.globalWarnings) ? t.globalWarnings : []
    totalQuestions.value = t.totalQuestions || 0
    bankName.value = '导入题库 ' + new Date().toISOString().slice(0, 10)
    list.value = []
    seenIdx.clear()
    nextPage = 0
    moreState.value = 'idle'
    await fetchPage(0)
    if (!totalQuestions.value) totalQuestions.value = seenIdx.size
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
  }
}


async function fetchPage(page) {
  moreState.value = 'loading'
  try {
    const r = await getTaskPreview(taskId, page, PAGE_SIZE)
    const items = Array.isArray(r && r.items) ? r.items : []
    for (const q of items) {
      if (!q || typeof q.index !== 'number' || seenIdx.has(q.index)) continue
      seenIdx.add(q.index)
      list.value.push(q)
    }
    nextPage = page + 1
    const total = typeof (r && r.total) === 'number' ? r.total : totalQuestions.value
    moreState.value = (items.length < PAGE_SIZE || seenIdx.size >= total) ? 'noMore' : 'idle'
  } catch (e) {
    moreState.value = 'failed'
    throw e
  }
}

async function onScrollToLower() {
  if (committed.value || moreState.value !== 'idle') return
  try {
    await fetchPage(nextPage)
  } catch (e) {
    toastError(e)
  }
}

async function retryMore() {
  if (moreState.value !== 'failed') return
  try {
    await fetchPage(nextPage)
  } catch (e) {
    toastError(e)
  }
}

function prevOverride(idx) {
  return store.overrides.get(idx) || {}
}

function stemOf(q) {
  return prevOverride(q.index).stem || q.stem
}


function edit(q) {
  if (committed.value) return
  uni.showActionSheet({
    itemList: ['改为单选', '改为多选', '改为判断', '改题干', '改答案'],
    success: async (r) => {
      try {
        if (r.tapIndex === 0 || r.tapIndex === 1 || r.tapIndex === 2) {
          const type = ['single', 'multiple', 'judge'][r.tapIndex]
          await patchQuestion(taskId, q.index, {idx: q.index, type})
          store.setOverride(q.index, {...prevOverride(q.index), idx: q.index, type})
        } else if (r.tapIndex === 3) {
          uni.showModal({
            title: '修改题干', editable: true, content: stemOf(q),
            success: async (m) => {
              if (!m.confirm) return
              const stem = (m.content || '').trim()
              if (!stem) return
              try {
                await patchQuestion(taskId, q.index, {idx: q.index, stem})
                store.setOverride(q.index, {...prevOverride(q.index), idx: q.index, stem})
              } catch (e) {
                toastError(e)
              }
            }
          })
        } else {

          uni.showModal({
            title: '修改答案', editable: true,
            placeholderText: '如 A 或 A,C',
            content: (prevOverride(q.index).answers || []).join(','),
            success: async (m) => {
              if (!m.confirm) return
              const answers = (m.content || '').split(/[,，、\s]+/).filter(Boolean)

              if (!answers.length) return
              try {
                await patchQuestion(taskId, q.index, {idx: q.index, answers})
                store.setOverride(q.index, {...prevOverride(q.index), idx: q.index, answers})
              } catch (e) {
                toastError(e)
              }
            }
          })
        }
      } catch (e) {
        toastError(e)
      }
    }
  })
}

function toggleExclude(idx) {
  if (committed.value) return
  store.toggleExclude(idx)
}

function goHome() {
  uni.switchTab({
    url: '/pages/index/index',
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}

async function commit() {
  if (committed.value) return goHome()
  if (committing.value) return
  committing.value = true
  try {
    const r = await commitTask(taskId, store.buildCommitPayload(bankName.value, 0))
    committed.value = true
    uni.showToast({title: `入库成功，去重 ${r.skippedDuplicateCount} 题`})
    store.reset()
    homeTimer = setTimeout(goHome, 800)
  } catch (e) {
    toastError(e)
  } finally {
    committing.value = false
  }
}
</script>

<style scoped>
.warn-bar {
  padding: 16rpx 24rpx;
  background: #fdf3e3;
}

.q-list {
  height: calc(100vh - 200rpx);
}

.qcard.excluded {
  opacity: .4;
}

.q-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 12rpx;
}

.tag.fixed {
  background: #eaf7ef;
  color: var(--ok);
}

.link {
  color: var(--pri);
  font-size: 24rpx;
  margin-left: auto;
}

.link.danger {
  color: var(--bad);
  margin-left: 16rpx;
}

.stem {
  margin-bottom: 8rpx;
}

.opt {
  padding-left: 24rpx;
}

.ans {
  color: var(--ok);
  margin-top: 8rpx;
}

.footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  padding: 16rpx 24rpx;
  display: flex;
  gap: 16rpx;
}

.name-input {
  flex: 1;
  border: 1rpx solid var(--line);
  border-radius: 48rpx;
  padding: 0 28rpx;
  font-size: 26rpx;
}

.done-hint {
  flex: 1;
  align-self: center;
}

.commit {
  width: 320rpx;
}

.retry {
  margin: 32rpx 48rpx 0;
}

.list-foot {
  text-align: center;
  padding: 24rpx 0;
  color: var(--sub, #999);
}
</style>
