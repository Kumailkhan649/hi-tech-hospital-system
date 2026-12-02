import axiosClient from './axiosClient.js'

export function getRadiologyRequests(params = {}) {

return axiosClient.get(
        '/radiology-requests',
        {
            params
        }
    )

}

export function createRadiologyRequest(data) {

return axiosClient.post(
        '/radiology-requests',
        data
    )

}

export function updateRadiologyRequest(id,data) {

return axiosClient.put(
        `/radiology-requests/${id}`,
        data
    )

}

export function getRadiologyRequest(id) {

return axiosClient.get(
        `/radiology-requests/${id}`
    )

}
export function uploadRadiologyImages(id, data) {

return axiosClient.post(
        `/radiology-requests/${id}/images`,
        data,
        {
            headers:{
                'Content-Type':'multipart/form-data'
            }
        }
    )

}