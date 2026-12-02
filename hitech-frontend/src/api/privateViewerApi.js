import axiosClient from './axiosClient.js'

// Use the same authenticated, environment-configured transport as the existing app.
export async function privateViewerGet(path) {
  const result = await axiosClient.get('/private-viewer' + path)
  return result?.data ?? result
}