<template>
  <view>
    <view v-if="loadFailed" class="empty">
      <view>加载失败</view>
      <view class="btn-pri import-btn" @click="refresh">点击重试</view>
    </view>
    <view v-else-if="loading" class="empty">
      <view>加载中…</view>
    </view>
    <view v-else-if="banks.length === 0" class="empty">
      <view>还没有题库</view>
      <view class="btn-pri import-btn" @click="goImport">导入第一个题库</view>
    </view>
    <view v-else>
      <view v-for="b in banks" :key="b.id" class="card" @click="openSheet(b)">
        <view class="bname">
          <text v-if="b.pinned" class="tag">置顶</text>
          {{ b.name }}
        </view>
        <view class="sub">{{ b.questionCount }} 题
          <template v-if="b.lastMode"> · 上次{{ b.lastMode === 'exam' ? '考试' : '练习' }} {{ b.lastScore }} 分
          </template>
        </view>
        <view class="sub">已练 {{ b.practicedCount }} 次</view>
      </view>
      <view class="btn-pri import-btn" @click="goImport">＋ 导入题库</view>
    </view>
    <BankSheet :visible="sheet.visible" :bank="sheet.bank"
               @close="sheet.visible = false" @rename="doRename" @toggle-pin="doPin"
               @start-practice="goPractice" @exam-config="goExamConfig" @delete="doDelete"/>
  </view>
</template>

<script setup>
import {reactive, ref} from 'vue'
import {onShow} from '@dcloudio/uni-app'
import BankSheet from '../../components/bank-sheet.vue'
import {listBanks, renameBank, pinBank, deleteBank} from '../../api/banks'
import {toastError} from '../../api/request'


const banks = ref([])
const loading = ref(true)
const loadFailed = ref(false)
const sheet = reactive({visible: false, bank: null})

async function refresh() {
  loading.value = true
  loadFailed.value = false
  try {
    const list = await listBanks()
    banks.value = Array.isArray(list) ? list : []
  } catch (e) {
    loadFailed.value = true
    toastError(e)
  } finally {
    loading.value = false
  }
}

onShow(refresh)


function goImport() {
  uni.navigateTo({
    url: '/pages/import/select',
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}

function openSheet(b) {
  sheet.bank = b;
  sheet.visible = true
}

function doRename() {
  sheet.visible = false
  uni.showModal({
    title: '题库改名', editable: true, placeholderText: '输入新名称',
    success: async (r) => {
      if (!r.confirm) return
      const name = (r.content || '').trim()
      if (!name) return
      try {
        await renameBank(sheet.bank.id, name);
        refresh()
      } catch (e) {
        toastError(e)
      }
    }
  })
}

async function doPin() {
  sheet.visible = false
  try {
    await pinBank(sheet.bank.id, !sheet.bank.pinned);
    refresh()
  } catch (e) {
    toastError(e)
  }
}

function doDelete() {
  const bank = sheet.bank
  sheet.visible = false
  uni.showModal({

    title: '删除题库', content: `确定删除「${bank.name}」？该题库的错题记录也会一并删除。`,
    success: async (r) => {
      if (!r.confirm) return
      try {
        await deleteBank(bank.id);
        refresh()
      } catch (e) {
        toastError(e)
      }
    }
  })
}

function goPractice() {
  sheet.visible = false
  uni.navigateTo({
    url: `/pages/practice/start?bankId=${sheet.bank.id}`,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}

function goExamConfig() {
  sheet.visible = false
  uni.navigateTo({
    url: `/pages/exam/config?bankId=${sheet.bank.id}`,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}
</script>

<style scoped>
.bname {
  font-size: 32rpx;
  font-weight: 600;
  margin-bottom: 8rpx;
}

.import-btn {
  margin: 32rpx 24rpx;
}
</style>
