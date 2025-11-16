// pages/index/index.js
const api = require('../../utils/api');
const app = getApp();

Page({
  data: {
    banners: [
      '/images/banner1.jpg',
      '/images/banner2.jpg',
      '/images/banner3.jpg'
    ],
    hotCourses: [],
    coaches: [],
    news: []
  },

  onLoad() {
    this.checkTenantCode();
    this.loadData();
  },

  onShow() {
    // 每次显示时检查登录状态
    if (app.checkLogin()) {
      this.loadData();
    }
  },

  // 检查商家代码
  checkTenantCode() {
    if (!app.globalData.tenantCode) {
      wx.showModal({
        title: '设置商家代码',
        editable: true,
        placeholderText: '请输入商家代码',
        success: (res) => {
          if (res.confirm && res.content) {
            app.setTenantCode(res.content);
            this.login();
          }
        }
      });
    } else {
      // 检查是否已登录
      if (!app.checkLogin()) {
        this.login();
      }
    }
  },

  // 登录
  async login() {
    const success = await app.login();
    if (success) {
      this.loadData();
    }
  },

  // 加载数据
  async loadData() {
    if (!app.checkLogin()) {
      return;
    }

    try {
      // 加载热门课程
      const coursesRes = await api.get('/student/courses', { limit: 4 }, false);
      if (coursesRes.success) {
        this.setData({
          hotCourses: coursesRes.data
        });
      }

      // 加载教练列表
      const coachesRes = await api.get('/coaches', { limit: 6 }, false);
      if (coachesRes.success) {
        this.setData({
          coaches: coachesRes.data.coaches
        });
      }

      // 模拟最新动态
      this.setData({
        news: [
          { date: '2024-01', content: '新学期课程开始报名啦！' },
          { date: '2024-01', content: '优秀学员展示活动圆满结束' },
          { date: '2023-12', content: '年终汇演精彩回顾' }
        ]
      });
    } catch (error) {
      console.error('加载数据失败:', error);
    }
  },

  // 跳转到课程详情
  goToCourseDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/courses/detail?id=${id}`
    });
  },

  // 页面跳转
  navigateTo(e) {
    const { url } = e.currentTarget.dataset;

    if (!app.checkLogin()) {
      this.login();
      return;
    }

    wx.navigateTo({
      url
    });
  },

  // 联系客服
  contactService() {
    wx.showModal({
      title: '联系客服',
      content: '客服电话: 400-123-4567',
      showCancel: false
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadData().then(() => {
      wx.stopPullDownRefresh();
    });
  }
});
