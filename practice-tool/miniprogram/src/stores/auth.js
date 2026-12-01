import {defineStore} from 'pinia'
import config from '../config/dev.js'
import {devLogin, fetchMe} from '../api/auth'
import {restoreAuth, hasAuth, clearAuth, toastError} from '../api/request'

export const useAuthStore = defineStore('auth', {
    state: () => ({userId: null}),
    actions: {
        async ensureLogin() {
            restoreAuth()
            if (hasAuth()) {
                try {
                    const me = await fetchMe()
                    this.userId = me.userId
                    return
                } catch (e) {
                    clearAuth()
                }
            }
            try {
                const data = await devLogin(config.userId)
                this.userId = data.userId
            } catch (e) {
                this.userId = null
                toastError(e)
            }
        }
    }
})
