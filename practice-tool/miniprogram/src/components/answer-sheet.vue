<template>
  <view v-if="visible" class="mask" @click="$emit('close')">
    <view class="sheet" @click.stop>
      <view class="grid">
        <view v-for="(q, i) in (questions || [])" :key="q.questionId"
              class="cell"
              :class="{ on: i === current, done: !!(answers || {})[q.questionId], marked: (markedIds || []).includes(q.questionId) }"
              @click="$emit('goto', i)">{{ i + 1 }}
        </view>
      </view>
      <view class="sheet-item" @click="$emit('submit')">完成练习并查看报告</view>
      <view class="sheet-item" @click="$emit('close')">继续作答</view>
    </view>
  </view>
</template>

<script setup>

defineProps({visible: Boolean, questions: Array, current: Number, answers: Object, markedIds: Array})
defineEmits(['close', 'goto', 'submit'])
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
  padding: 28rpx;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.cell {
  width: 72rpx;
  height: 72rpx;
  line-height: 72rpx;
  text-align: center;
  border-radius: 12rpx;
  background: var(--bg);
  font-size: 26rpx;
}

.cell.done {
  background: var(--pri-dim);
  color: var(--pri);
}

.cell.marked::after {
  content: '·';
  color: var(--warn);
}

.cell.on {
  outline: 2rpx solid var(--pri);
}

.sheet-item {
  padding: 28rpx;
  text-align: center;
  border-top: 1rpx solid var(--line);
  color: var(--pri);
}
</style>
