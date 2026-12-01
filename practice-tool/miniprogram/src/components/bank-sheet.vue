<template>
  <view v-if="visible" class="mask" @click="$emit('close')">
    <view class="sheet" @click.stop>
      <view class="st">{{ bank?.name || '' }}</view>
      <view class="sheet-item" @click="$emit('rename')">改名</view>
      <view class="sheet-item" @click="$emit('toggle-pin')">{{ bank?.pinned ? '取消置顶' : '置顶' }}</view>
      <view class="sheet-item" @click="$emit('start-practice')">开始练习</view>
      <view class="sheet-item" @click="$emit('exam-config')">模拟考试</view>
      <view class="sheet-item danger" @click="$emit('delete')">删除题库</view>
      <view class="sheet-item" @click="$emit('close')">取消</view>
    </view>
  </view>
</template>

<script setup>
defineProps({visible: Boolean, bank: Object})
defineEmits(['close', 'rename', 'toggle-pin', 'start-practice', 'exam-config', 'delete'])
</script>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, .45);
  z-index: 99;
}

.sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  padding-bottom: 32rpx;
}

.st {
  text-align: center;
  color: var(--sub);
  font-size: 24rpx;
  padding: 28rpx 0 8rpx;
}

.sheet-item {
  padding: 30rpx;
  text-align: center;
  border-top: 1rpx solid var(--line);
}

.sheet-item.danger {
  color: var(--bad);
}
</style>
