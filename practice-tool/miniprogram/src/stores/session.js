import {defineStore} from 'pinia'


const TRUE_WORDS = ['true', '对', '正确', '是', '√', 't', 'y']
const FALSE_WORDS = ['false', '错', '错误', '否', '×', 'f', 'n']

function toBool(x) {
    const s = String(x).trim().toLowerCase()
    if (TRUE_WORDS.includes(s)) return true
    if (FALSE_WORDS.includes(s)) return false
    return null
}

function asBool(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return null
    const mapped = arr.map(toBool)
    if (mapped.some((v) => v === null)) return null
    return mapped.every((v) => v === mapped[0]) ? mapped[0] : null
}

export const useSessionStore = defineStore('session', {
    state: () => ({
        recordId: null,
        mode: 'practice',
        fullScore: null,
        deadlineAt: null,
        serverTime: null,
        questionList: [],
        current: 0,
        answers: {},
        durations: {},
        marked: new Set()
    }),
    getters: {
        total: (s) => s.questionList.length,
        currentQuestion: (s) => s.questionList[s.current] || null,
        answeredCount: (s) => Object.keys(s.answers).length,
        markedIds: (s) => [...s.marked]
    },
    actions: {
        startSession(resp) {
            this.recordId = resp.recordId
            this.mode = resp.mode
            this.fullScore = resp.fullScore
            this.deadlineAt = resp.deadlineAt
            this.serverTime = resp.serverTime
            this.questionList = resp.questions || []
            this.current = 0
            this.answers = {}
            this.durations = {}
            this.marked = new Set()
        },

        answer(questionId, ans) {
            if (ans == null || ans.length === 0) delete this.answers[questionId]
            else this.answers[questionId] = ans
        },
        setDuration(questionId, ms) {
            this.durations[questionId] = ms
        },

        restore(plan) {
            if (!plan) return
            this.answers = {...plan.answers}
            this.durations = {...plan.durations}
            this.marked = new Set(plan.marked)
            this.goto(plan.current)
        },
        toggleMark(questionId) {
            this.marked.has(questionId) ? this.marked.delete(questionId) : this.marked.add(questionId)
        },
        goto(i) {
            const n = Number(i)
            if (!Number.isInteger(n)) return
            if (n >= 0 && n < this.questionList.length) this.current = n
        },
        isCorrectLocal(questionId, userAnswer) {
            const q = this.questionList.find((x) => x.questionId === questionId)
            if (!q || !q.answers || q.answers.length === 0) return false
            if (userAnswer == null || userAnswer.length === 0) return false

            if (q.type === 'judge') {
                const expected = asBool(q.answers)
                const actual = asBool(userAnswer)
                if (expected !== null && actual !== null) return expected === actual
            }
            const norm = (arr) => [...arr].map((x) => String(x).trim().toLowerCase()).sort()
            return JSON.stringify(norm(q.answers)) === JSON.stringify(norm(userAnswer))
        },
        buildSubmitPayload() {
            return Object.entries(this.answers).map(([qid, ans]) => ({
                questionId: Number(qid),
                answer: ans,
                durationMs: this.durations[qid] || 0
            }))
        }
    }
})
