import axiosClient from './axiosClient.js'
import { singleFlightRead } from './singleFlightRead.js'

export async function getNotifications(params = {}) {
  const key = `notifications:list:${JSON.stringify(params)}`
  const response = await singleFlightRead(key, () => axiosClient.get('/notifications', { params }))
  return response.data
}

export async function getUnreadNotificationCount() {
  const response = await axiosClient.get('/notifications/unread-count')
  return response.data
}

export async function markNotificationRead(id) {
  const response = await axiosClient.patch(`/notifications/${encodeURIComponent(id)}/read`)
  return response.data
}

export async function markAllNotificationsRead() {
  const response = await axiosClient.patch('/notifications/read-all')
  return response.data
}