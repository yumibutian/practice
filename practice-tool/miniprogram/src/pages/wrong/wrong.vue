<template>

  <view v-if="loadFailed" class="empty">
    <view>加载失败</view>
    <view class="btn-pri retry" @click="load">点击重试</view>
  </view>
  <view v-else-if="loading" class="empty">
    <view>加载中…</view>
  </view>
  <view v-else>
    <view class="card" v-if="banks.length === 0">
      <view class="empty">还没有错题，去练习吧</view>
    </view>

    <view class="card bank" v-for="b in banks" :key="b.bankId" @click="openBank(b)">
      <view class="bank-row">
        <view class="bank-name">{{ b.name }}</view>
        <view class="btn-pri bank-btn" :class="{ 'btn-dis': b.pending === 0 }" @click.stop="practice(b)">
          {{ b.pending === 0 ? '已掌握' : '练习错题' }}
        </view>
      </view>
      <view class="sub">未掌握 {{ b.pending }} 题 · 共 {{ b.total }} 题</view>
      <view class="sub" v-if="b.lastText">最近错于 {{ b.lastText }}</view>
    </view>
  </view>
</template>

<script setup>
import {computed, ref} from 'vue'
import {onShow} from '@dcloudio/uni-app'
import {listWrong} from '../../api/wrong'
import {toastError} from '../../api/request'


const items = ref([])
const loading = ref(true)
const loadFailed = ref(false)


const banks = computed(() => {
  const map = new Map()
  const order = []
  for (const w of items.value) {
    if (!map.has(w.bankId)) {
      map.set(w.bankId, [])
      order.push(w.bankId)
    }
    map.get(w.bankId).push(w)
  }
  return order.map((bankId) => {
    const bucket = map.get(bankId)
    return {
      bankId,

      name: (bucket.find((w) => w.bankName) || {}).bankName || '题库已删除',
      total: bucket.length,
      pending: bucket.filter((w) => !w.mastered).length,
      lastText: formatWhen(bucket[0].lastWrongAt)
    }
  })
})


function formatWhen(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(value || ''))
  return m ? `${m[2]}-${m[3]} ${m[4]}:${m[5]}` : ''
}

onShow(() => {
  load()
})

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    const list = await listWrong()
    items.value = Array.isArray(list) ? list : []
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
  }
}

function openBank(b) {
  uni.navigateTo({
    url: `/pages/wrong/bank?bankId=${b.bankId}&name=${encodeURIComponent(b.name)}`,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}


function practice(b) {
  if (b.pending === 0) {
    return toastError({message: '该题库的错题都已掌握'})
  }
  uni.navigateTo({
    url: `/pages/practice/practice?bankId=${b.bankId}&scope=WRONG`,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.retry {
  margin: 32rpx 48rpx 0;
}

.bank-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.bank-name {
  font-size: 30rpx;
  font-weight: 600;
  flex: 1;
  margin-right: 16rpx;
}

.bank-btn {
  margin: 0;
  padding: 10rpx 28rpx;
  font-size: 26rpx;
  flex: none;
}
</style>
