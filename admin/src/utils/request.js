import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import store from '@/store'
import router from '@/router'

// 创建axios实例
const service = axios.create({
  baseURL: process.env.VUE_APP_API_BASE_URL || 'http://localhost:3000/api/v1',
  timeout: 15000
})

// 请求拦截器
service.interceptors.request.use(
  config => {
    // 添加token
    const token = store.state.token
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`
    }
    return config
  },
  error => {
    console.error('请求错误:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
service.interceptors.response.use(
  response => {
    const res = response.data

    // 如果不是成功状态
    if (!res.success) {
      ElMessage({
        message: res.message || '请求失败',
        type: 'error',
        duration: 3000
      })

      // 处理订阅相关错误
      if (res.code === 'SUBSCRIPTION_SUSPENDED' ||
          res.code === 'SUBSCRIPTION_EXPIRED' ||
          res.code === 'ARREARS_EXIST') {
        ElMessageBox.alert(res.message, '提示', {
          confirmButtonText: '确定',
          type: 'warning',
          callback: () => {
            router.push('/subscription')
          }
        })
      }

      return Promise.reject(new Error(res.message || '请求失败'))
    } else {
      return res
    }
  },
  error => {
    console.error('响应错误:', error)

    // 处理401未授权
    if (error.response && error.response.status === 401) {
      ElMessage({
        message: '登录已过期，请重新登录',
        type: 'error',
        duration: 3000
      })

      store.commit('LOGOUT')
      router.push('/login')
      return Promise.reject(error)
    }

    // 处理403权限不足
    if (error.response && error.response.status === 403) {
      ElMessage({
        message: error.response.data?.message || '权限不足',
        type: 'error',
        duration: 3000
      })
      return Promise.reject(error)
    }

    ElMessage({
      message: error.message || '网络错误',
      type: 'error',
      duration: 3000
    })

    return Promise.reject(error)
  }
)

export default service
