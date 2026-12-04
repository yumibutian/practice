const PROFILE_KEY = 'quiz_profile'

function emptyProfile() {
    return {nickname: '', avatarUrl: ''}
}

function normalizeProfile(value) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
    return {
        nickname: typeof source.nickname === 'string' ? source.nickname.trim() : '',
        avatarUrl: typeof source.avatarUrl === 'string' ? source.avatarUrl.trim() : ''
    }
}

export function readProfile() {
    try {
        const stored = uni.getStorageSync(PROFILE_KEY)
        if (!stored) return emptyProfile()
        const value = typeof stored === 'string' ? JSON.parse(stored) : stored
        return normalizeProfile(value)
    } catch (e) {
        return emptyProfile()
    }
}

export function saveProfile(patch = {}) {
    const next = normalizeProfile({...readProfile(), ...patch})
    uni.setStorageSync(PROFILE_KEY, next)
    return next
}

export function displayName(userId, nickname) {
    const name = String(nickname || '').trim()
    if (name) return name
    return `用户 ${userId == null ? '' : userId}`.trim()
}

export function avatarInitial(nickname) {
    const name = String(nickname || '').trim()
    if (!name) return ''
    return Array.from(name)[0].toUpperCase()
}
