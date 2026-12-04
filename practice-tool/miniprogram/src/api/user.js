import {request} from './request'

export function fetchProfile() {
    return request({url: '/user/profile'})
}
