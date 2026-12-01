import {defineStore} from 'pinia'

export const useImportStore = defineStore('import', {
    state: () => ({
        taskId: null,
        excluded: new Set(),
        overrides: new Map()
    }),
    actions: {
        beginTask(taskId) {
            this.taskId = taskId
            this.excluded = new Set()
            this.overrides = new Map()
        },
        toggleExclude(idx) {
            this.excluded.has(idx) ? this.excluded.delete(idx) : this.excluded.add(idx)
        },
        setOverride(idx, override) {
            this.overrides.set(idx, override)
        },
        buildCommitPayload(bankName, visibility) {
            return {
                bankName,
                visibility,
                excludedIdx: [...this.excluded],
                overrides: [...this.overrides.values()]
            }
        },
        reset() {
            this.taskId = null;
            this.excluded = new Set();
            this.overrides = new Map()
        }
    }
})
