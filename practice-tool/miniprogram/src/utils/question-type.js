const LABELS = Object.freeze({
    single: '单选',
    multiple: '多选',
    judge: '判断',
    fill: '填空',
    essay: '问答',
    material: '材料'
})

export function typeLabel(type) {
    const code = String(type || '').trim().toLowerCase()
    return LABELS[code] || '其他'
}
