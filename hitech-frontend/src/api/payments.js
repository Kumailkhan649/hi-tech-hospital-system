import axiosClient from './axiosClient.js'

                                                                         
export function getDailyReport(date, options = {}) {
  return axiosClient.get('/payments/daily-report', {
    params: { date, ...options },
  })
}
