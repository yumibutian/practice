function entries(value) {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? Object.entries(value)
        : []
}

function questionId(value) {
    const id = Number(value)
    return Number.isInteger(id) && id > 0 ? id : null
}

function answerArray(value) {
    if (!Array.isArray(value)) return []
    return value.filter((item) => typeof item === 'string' && item.trim().length > 0)
}

function normalizeAnswers(input, validIds) {
    const output = {}
    let dropped = 0
    for (const [key, value] of entries(input)) {
        const id = questionId(key)
        if (id === null || (validIds && !validIds.has(id))) {
            dropped++
            continue
        }
        const answer = answerArray(value)
        if (answer.length === 0) {
            dropped++
            continue
        }
        output[id] = answer
    }
    return {answers: output, dropped}
}

function normalizeDurations(input, validIds) {
    const output = {}
    for (const [key, value] of entries(input)) {
        const id = questionId(key)
        const duration = Number(value)
        if (id === null || (validIds && !validIds.has(id))) continue
        if (Number.isFinite(duration) && duration >= 0) output[id] = Math.round(duration)
    }
    return output
}

function normalizeMarked(input, validIds) {
    const values = input instanceof Set ? [...input] : (Array.isArray(input) ? input : [])
    const output = []
    const seen = new Set()
    for (const value of values) {
        const id = questionId(value)
        if (id === null || (validIds && !validIds.has(id)) || seen.has(id)) continue
        seen.add(id)
        output.push(id)
    }
    return output
}

function normalizeJudged(input, validIds) {
    const output = {}
    for (const [key, value] of entries(input)) {
        const id = questionId(key)
        if (id === null || (validIds && !validIds.has(id)) || typeof value !== 'boolean') continue
        output[id] = value
    }
    return output
}

function stableStringify(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value)
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
}

export function buildProgress({current, answers, durations, marked, judged}) {
    return {
        current: Number.isInteger(Number(current)) && Number(current) >= 0 ? Number(current) : 0,
        answers: normalizeAnswers(answers).answers,
        durations: normalizeDurations(durations),
        marked: normalizeMarked(marked),
        judged: normalizeJudged(judged),
        savedAt: Date.now()
    }
}

export function progressFingerprint(progress) {
    if (!progress || typeof progress !== 'object') return ''
    const {savedAt, ...content} = progress
    return stableStringify(content)
}

export function planRestore(progress, questionList) {
    if (!progress || !Array.isArray(questionList) || questionList.length === 0) return null

    let source = progress
    if (typeof progress === 'string') {
        try {
            source = JSON.parse(progress)
        } catch (e) {
            return null
        }
    }
    if (!source || typeof source !== 'object' || Array.isArray(source)) return null

    const validIds = new Set(questionList.map((q) => questionId(q && q.questionId)).filter((id) => id !== null))
    if (validIds.size === 0) return null

    const restoredAnswers = normalizeAnswers(source.answers, validIds)
    const last = questionList.length - 1
    const requested = Number(source.current)
    const current = Number.isInteger(requested) ? Math.min(last, Math.max(0, requested)) : 0

    return {
        answers: restoredAnswers.answers,
        durations: normalizeDurations(source.durations, validIds),
        marked: normalizeMarked(source.marked, validIds),
        judged: normalizeJudged(source.judged, validIds),
        current,
        dropped: restoredAnswers.dropped
    }
}
