// app.js
const api = require('./utils/api');

App({
  globalData: {
    userInfo: null,
    token: null,
    tenantCode: '', // 商家代码，需要在首次使用时设置
    hasLogin: false
  },

  onLaunch() {
    console.log('小程序启动');

    // 从缓存读取token和用户信息
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    const tenantCode = wx.getStorageSync('tenantCode');

    if (token && userInfo) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
      this.globalData.hasLogin = true;
    }

    if (tenantCode) {
      this.globalData.tenantCode = tenantCode;
    }

    // 检查更新
    this.checkUpdate();
  },

  // 检查小程序更新
  checkUpdate() {
    if (wx.canIUse('getUpdateManager')) {
      const updateManager = wx.getUpdateManager();

      updateManager.onCheckForUpdate((res) => {
        if (res.hasUpdate) {
          updateManager.onUpdateReady(() => {
            wx.showModal({
              title: '更新提示',
              content: '新版本已经准备好，是否重启应用？',
              success(res) {
                if (res.confirm) {
                  updateManager.applyUpdate();
                }
              }
            });
          });

          updateManager.onUpdateFailed(() => {
            wx.showModal({
              title: '更新失败',
              content: '新版本下载失败，请检查网络',
              showCancel: false
            });
          });
        }
      });
    }
  },

  // 登录
  async login() {
    try {
      // 获取code
      const { code } = await wx.login();

      if (!code) {
        throw new Error('获取code失败');
      }

      // 如果没有商家代码，需要先设置
      if (!this.globalData.tenantCode) {
        wx.showModal({
          title: '提示',
          content: '请先设置商家代码',
          showCancel: false
        });
        return false;
      }

      // 调用登录接口
      const res = await api.post('/auth/wechat-login', {
        code,
        tenantCode: this.globalData.tenantCode
      });

      if (res.success) {
        const { token, user, isNewUser } = res.data;

        // 保存token和用户信息
        this.globalData.token = token;
        this.globalData.userInfo = user;
        this.globalData.hasLogin = true;

        wx.setStorageSync('token', token);
        wx.setStorageSync('userInfo', user);

        // 如果是新用户，引导完善信息
        if (isNewUser) {
          wx.showModal({
            title: '欢迎',
            content: '欢迎使用舞蹈培训系统，请完善个人信息',
            success(modalRes) {
              if (modalRes.confirm) {
                wx.navigateTo({
                  url: '/pages/profile/edit'
                });
              }
            }
          });
        }

        return true;
      }
    } catch (error) {
      console.error('登录失败:', error);
      wx.showToast({
        title: '登录失败',
        icon: 'none'
      });
      return false;
    }
  },

  // 退出登录
  logout() {
    this.globalData.token = null;
    this.globalData.userInfo = null;
    this.globalData.hasLogin = false;

    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');

    wx.reLaunch({
      url: '/pages/index/index'
    });
  },

  // 设置商家代码
  setTenantCode(code) {
    this.globalData.tenantCode = code;
    wx.setStorageSync('tenantCode', code);
  },

  // 检查登录状态
  checkLogin() {
    return this.globalData.hasLogin;
  },

  // 获取用户信息
  getUserInfo() {
    return this.globalData.userInfo;
  },

  // 获取token
  getToken() {
    return this.globalData.token;
  }
});
