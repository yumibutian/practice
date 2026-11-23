<template>
  <view class="page">

    <view class="card me">
      <button class="avatar" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
        <image v-if="avatarUrl" class="avatar-img" :src="avatarUrl" mode="aspectFill"/>
        <text v-else-if="initial" class="avatar-txt">{{ initial }}</text>
        <view v-else class="avatar-ic"/>
      </button>
      <view class="me-txt">
        <input
            v-if="editingName"
            class="nm nm-input"
            type="nickname"
            :value="nickname"
            placeholder="填写昵称"
            :focus="true"
            maxlength="20"
            @blur="onNameChange"
            @confirm="onNameChange"
        />
        <view v-else class="nm" @click="startEditName">{{ nameText }}</view>
        <view class="dc">{{ summaryText }}</view>
      </view>
    </view>

    <view class="card stat3">
      <view class="st">
        <text class="num">{{ practicedText }}</text>
        <text class="lb">累计练习</text>
      </view>
      <view class="st">
        <text class="num">{{ accuracyText }}</text>
        <text class="lb">平均正确率</text>
      </view>
      <view class="st">
        <text class="num">{{ streakText }}</text>
        <text class="lb">连续打卡</text>
      </view>
    </view>
    <view v-if="loadFailed" class="card retry-card">
      <view class="retry" @click="load">学习数据加载失败，点击重试</view>
    </view>

    <view class="card list">
      <view
          v-for="item in mainActions"
          :key="item.key"
          class="li"
          @click="onAction(item.key)"
      >
        <view class="ic" :class="'ic-' + item.icon"/>
        <text class="li-txt">{{ item.label }}</text>
        <view class="ar"/>
      </view>
    </view>

    <view class="card list">
      <view
          v-for="item in legalActions"
          :key="item.key"
          class="li"
          @click="onAction(item.key)"
      >
        <view class="ic" :class="'ic-' + item.icon"/>
        <text class="li-txt">{{ item.label }}</text>
        <view class="ar"/>
      </view>
    </view>

    <view class="ver">版本 {{ version }} · 解析服务由服务器提供</view>
  </view>
</template>

<script setup>
import {computed, ref} from 'vue'
import {onShow} from '@dcloudio/uni-app'
import config from '../../config/dev.js'
import {fetchProfile} from '../../api/user'
import {toastError} from '../../api/request'
import {useAuthStore} from '../../stores/auth'
import {readProfile, saveProfile, displayName, avatarInitial} from '../../utils/profile'

const version = config.version
const auth = useAuthStore()

const stats = ref(null)
const loadFailed = ref(false)

const profile = ref(readProfile())
const editingName = ref(false)

const nickname = computed(() => profile.value.nickname)
const avatarUrl = computed(() => profile.value.avatarUrl)
const initial = computed(() => avatarInitial(profile.value.nickname))
const nameText = computed(() => displayName(auth.userId, profile.value.nickname))

const practicedText = computed(() => (stats.value ? String(stats.value.practiced) : '—'))
const accuracyText = computed(() => (stats.value ? `${stats.value.accuracy}%` : '—'))
const streakText = computed(() => (stats.value ? String(stats.value.streakDays) : '—'))
const summaryText = computed(() => (stats.value
    ? `已创建 ${stats.value.bankCount} 个题库 · 累计练习 ${stats.value.practiced} 题`
    : '学习数据加载失败，点击重试'))

const mainActions = [
  {key: 'banks', icon: 'book', label: '题库管理'},
  {key: 'storage', icon: 'refresh', label: '存储与缓存'},
  {key: 'subscribe', icon: 'bell', label: '订阅消息'}
]

const legalActions = [
  {key: 'agreement', icon: 'doc', label: '用户协议与隐私政策'},
  {key: 'feedback', icon: 'warn', label: '内容反馈与举报'}
]

onShow(() => {
  profile.value = readProfile()
  load()
})

async function load() {
  loadFailed.value = false
  try {
    const data = await fetchProfile()
    stats.value = data || null
    if (!data) loadFailed.value = true
  } catch (e) {
    stats.value = null
    loadFailed.value = true
    toastError(e)
  }
}

function startEditName() {
  editingName.value = true
}

function onNameChange(e) {
  const value = e && e.detail ? String(e.detail.value || '') : ''
  profile.value = saveProfile({nickname: value.trim()})
  editingName.value = false
}

function onChooseAvatar(e) {
  const tempPath = e && e.detail ? e.detail.avatarUrl : ''
  if (!tempPath) {
    toastError({message: '没有拿到头像，请重试'})
    return
  }
  profile.value = saveProfile({avatarUrl: persistAvatar(tempPath)})
}

function persistAvatar(tempPath) {
  try {
    const target = `${uni.env.USER_DATA_PATH}/avatar-${Date.now()}`
    uni.getFileSystemManager().copyFileSync(tempPath, target)
    return target
  } catch (err) {
    return tempPath
  }
}

function onAction(key) {
  if (key === 'banks') return goBanks()
  if (key === 'storage') return go('/pages/mine/storage')
  if (key === 'subscribe') return requestSubscribe()
  if (key === 'agreement') return go('/pages/mine/legal?type=agreement')
  if (key === 'feedback') return go('/pages/mine/feedback')
}

function goBanks() {
  uni.switchTab({
    url: '/pages/index/index',
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}

function go(url) {
  uni.navigateTo({
    url,
    fail: (err) => toastError({message: (err && err.errMsg) || '页面跳转失败，请重试'})
  })
}

function requestSubscribe() {
  const tmplIds = config.subscribeTemplateIds || []
  if (tmplIds.length === 0) {
    return uni.showModal({
      title: '暂未开放',
      content: '订阅消息需要在小程序后台申请模板后才能开启，当前版本还没有配置。',
      showCancel: false
    })
  }
  uni.requestSubscribeMessage({
    tmplIds,
    success: (res) => {
      const accepted = tmplIds.filter((id) => res && res[id] === 'accept')
      uni.showToast({
        title: accepted.length === tmplIds.length ? '订阅成功' : '未全部订阅',
        icon: 'none'
      })
    },
    fail: () => toastError({message: '订阅失败，请重试'})
  })
}
</script>

<style scoped>
.page {
  padding-bottom: 40rpx;
}

.avatar {
  width: 104rpx;
  height: 104rpx;
  padding: 0;
  margin: 0;
  border-radius: 50%;
  background: var(--pri-dim);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.avatar::after {
  border: none;
}

.avatar-img {
  width: 104rpx;
  height: 104rpx;
}

.avatar-txt {
  font-size: 40rpx;
  font-weight: 500;
  color: var(--pri);
  line-height: 1;
}

.avatar-ic {
  width: 56rpx;
  height: 56rpx;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNGY2ZWY3IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48Y2lyY2xlIGN4PSIxMiIgY3k9IjgiIHI9IjMuNiIvPjxwYXRoIGQ9Ik01IDIwYTcgNyAwIDAxMTQgMCIvPjwvc3ZnPg==");
}

.me {
  display: flex;
  align-items: center;
  gap: 28rpx;
}

.me-txt {
  flex: 1;
  min-width: 0;
}

.nm {
  font-size: 32rpx;
  font-weight: 600;
}

.nm-input {
  height: 48rpx;
  line-height: 48rpx;
  font-weight: 600;
}

.dc {
  font-size: 24rpx;
  color: var(--sub);
  margin-top: 8rpx;
}

.stat3 {
  display: flex;
  align-items: center;
  padding: 32rpx 0;
}

.st {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.st + .st {
  border-left: 2rpx solid var(--line);
}

.num {
  font-size: 40rpx;
  font-weight: 600;
  line-height: 1.1;
}

.lb {
  font-size: 24rpx;
  color: var(--sub);
}

.retry-card {
  padding: 0;
}

.retry {
  text-align: center;
  padding: 24rpx 0;
  color: var(--pri);
  font-size: 26rpx;
}


.list {
  padding: 0;
  overflow: hidden;
}

.li {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 30rpx 28rpx;
}

.li + .li {
  border-top: 2rpx solid var(--line);
}

.li-txt {
  font-size: 30rpx;
  flex: 1;
}

.ar {
  width: 14rpx;
  height: 14rpx;
  flex: none;
  border-right: 3rpx solid rgba(0, 0, 0, .25);
  border-top: 3rpx solid rgba(0, 0, 0, .25);
  transform: rotate(45deg);
}

.ic {
  width: 40rpx;
  height: 40rpx;
  flex: none;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.ic-book {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNjY2NjY2IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNNCA1LjVBMS41IDEuNSAwIDAxNS41IDRIMTBhMiAyIDAgMDEyIDJ2MTNhMiAyIDAgMDAtMi0ySDR6Ii8+PHBhdGggZD0iTTIwIDUuNUExLjUgMS41IDAgMDAxOC41IDRIMTRhMiAyIDAgMDAtMiAydjEzYTIgMiAwIDAxMi0yaDZ6Ii8+PC9zdmc+");
}

.ic-refresh {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNjY2NjY2IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjAgMTJhOCA4IDAgMTEtMi40LTUuNyIvPjxwYXRoIGQ9Ik0yMCA0djQuNWgtNC41Ii8+PC9zdmc+");
}

.ic-bell {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNjY2NjY2IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNNi41IDE3VjExYTUuNSA1LjUgMCAwMTExIDB2NmwxLjUgMmgtMTR6Ii8+PHBhdGggZD0iTTEwLjUgMjAuNWExLjggMS44IDAgMDAzIDAiLz48L3N2Zz4=");
}

.ic-doc {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNjY2NjY2IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cmVjdCB4PSI0LjUiIHk9IjMuNSIgd2lkdGg9IjE1IiBoZWlnaHQ9IjE3IiByeD0iMS41Ii8+PHBhdGggZD0iTTggOGg4TTggMTJoOE04IDE2aDQiLz48L3N2Zz4=");
}

.ic-warn {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNjY2NjY2IiBzdHJva2Utd2lkdGg9IjEuNyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMTIgNC41bDguNSAxNWgtMTd6Ii8+PHBhdGggZD0iTTEyIDEwdjQuNU0xMiAxNy4ydi4xIi8+PC9zdmc+");
}

.ver {
  text-align: center;
  color: var(--sub);
  font-size: 22rpx;
  margin-top: 16rpx;
}
</style>
