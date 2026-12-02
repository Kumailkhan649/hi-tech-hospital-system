import axiosClient from './axiosClient.js'

export function getLabRequests(params = {}) {

return axiosClient.get(
        '/lab-requests',
        {
            params
        }
    )

}

export function createLabRequest(data) {

return axiosClient.post(
        '/lab-requests',
        data
    )

}

export function updateLabRequest(id, data) {

return axiosClient.put(
        `/lab-requests/${id}`,
        data
    )

}

export function getLabRequest(id) {

return axiosClient.get(
        `/lab-requests/${id}`
    )

}