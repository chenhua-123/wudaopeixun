// pages/courses/detail.js
const api = require('../../utils/api');
const app = getApp();

Page({
  data: {
    courseId: null,
    course: {},
    classes: [],
    levelText: {
      'beginner': '初级',
      'intermediate': '中级',
      'advanced': '高级',
      'professional': '专业'
    },
    statusText: {
      'enrolling': '招生中',
      'in_progress': '进行中',
      'completed': '已结束',
      'cancelled': '已取消'
    }
  },

  onLoad(options) {
    const { id } = options;
    if (id) {
      this.setData({ courseId: id });
      this.loadCourseDetail();
    }
  },

  // 加载课程详情
  async loadCourseDetail() {
    try {
      const res = await api.get(`/courses/${this.data.courseId}`);

      if (res.success) {
        const { course, classes } = res.data;

        // 解析syllabus
        if (course.syllabus && typeof course.syllabus === 'string') {
          course.syllabus = JSON.parse(course.syllabus);
        }

        this.setData({
          course,
          classes
        });
      }
    } catch (error) {
      console.error('加载课程详情失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  // 报名课程（不指定班级）
  enrollNow() {
    if (!app.checkLogin()) {
      app.login();
      return;
    }

    wx.navigateTo({
      url: `/pages/enrollment/create?courseId=${this.data.courseId}`
    });
  },

  // 报名指定班级
  enrollClass(e) {
    if (!app.checkLogin()) {
      app.login();
      return;
    }

    const { classId } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/enrollment/create?courseId=${this.data.courseId}&classId=${classId}`
    });
  },

  // 联系客服
  contactService() {
    wx.showModal({
      title: '联系客服',
      content: '客服电话: 400-123-4567\n工作时间: 9:00-18:00',
      showCancel: false
    });
  },

  // 分享
  onShareAppMessage() {
    return {
      title: this.data.course.course_name,
      path: `/pages/courses/detail?id=${this.data.courseId}`,
      imageUrl: this.data.course.cover_image
    };
  }
});
