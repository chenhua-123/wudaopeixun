import { createStore } from 'vuex'
import request from '@/utils/request'

export default createStore({
  state: {
    token: localStorage.getItem('admin_token') || '',
    userInfo: JSON.parse(localStorage.getItem('admin_userInfo') || '{}'),
    tenantInfo: JSON.parse(localStorage.getItem('admin_tenantInfo') || '{}')
  },

  mutations: {
    SET_TOKEN(state, token) {
      state.token = token
      localStorage.setItem('admin_token', token)
    },

    SET_USER_INFO(state, userInfo) {
      state.userInfo = userInfo
      localStorage.setItem('admin_userInfo', JSON.stringify(userInfo))
    },

    SET_TENANT_INFO(state, tenantInfo) {
      state.tenantInfo = tenantInfo
      localStorage.setItem('admin_tenantInfo', JSON.stringify(tenantInfo))
    },

    LOGOUT(state) {
      state.token = ''
      state.userInfo = {}
      state.tenantInfo = {}
      localStorage.removeItem('admin_token')
      localStorage.removeItem('admin_userInfo')
      localStorage.removeItem('admin_tenantInfo')
    }
  },

  actions: {
    // 登录
    async login({ commit }, { username, password }) {
      try {
        const res = await request.post('/auth/login', {
          username,
          password
        })

        if (res.success) {
          const { token, user } = res.data

          commit('SET_TOKEN', token)
          commit('SET_USER_INFO', user)

          // 如果是商家管理员，获取租户信息
          if (user.role === 'tenant_admin' && user.tenantId) {
            const tenantRes = await request.get('/subscription/info')
            if (tenantRes.success) {
              commit('SET_TENANT_INFO', tenantRes.data.tenant)
            }
          }

          return true
        }
        return false
      } catch (error) {
        console.error('登录失败:', error)
        return false
      }
    },

    // 退出登录
    logout({ commit }) {
      commit('LOGOUT')
    },

    // 获取用户信息
    async getUserInfo({ commit }) {
      try {
        const res = await request.get('/users/profile')
        if (res.success) {
          commit('SET_USER_INFO', res.data)
        }
      } catch (error) {
        console.error('获取用户信息失败:', error)
      }
    },

    // 获取租户信息
    async getTenantInfo({ commit }) {
      try {
        const res = await request.get('/subscription/info')
        if (res.success) {
          commit('SET_TENANT_INFO', res.data.tenant)
        }
      } catch (error) {
        console.error('获取租户信息失败:', error)
      }
    }
  },

  getters: {
    isLoggedIn: state => !!state.token,
    userName: state => state.userInfo?.realName || state.userInfo?.username || '',
    userRole: state => state.userInfo?.role || '',
    tenantName: state => state.tenantInfo?.company_name || '',
    subscriptionStatus: state => state.tenantInfo?.subscription_status || '',
    isSubscriptionActive: state => state.tenantInfo?.subscription_status === 'active'
  }
})
