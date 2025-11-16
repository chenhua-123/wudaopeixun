// pages/enrollment/create.js
const api = require('../../utils/api');
const payment = require('../../utils/payment');
const app = getApp();

Page({
  data: {
    courseId: null,
    classId: null,
    course: {},
    classes: [],
    selectedClass: null,
    userInfo: {},
    remarks: '',
    discountAmount: 0,
    totalAmount: 0,
    agreed: false,
    canSubmit: false,
    showClassModal: false,
    selectedDiscount: null
  },

  onLoad(options) {
    const { courseId, classId } = options;

    this.setData({
      courseId,
      classId,
      userInfo: app.getUserInfo()
    });

    this.loadCourseDetail();
  },

  // 加载课程详情
  async loadCourseDetail() {
    try {
      const res = await api.get(`/courses/${this.data.courseId}`);

      if (res.success) {
        const { course, classes } = res.data;

        this.setData({
          course,
          classes,
          totalAmount: course.price
        });

        // 如果指定了班级ID，自动选择
        if (this.data.classId) {
          const selectedClass = classes.find(c => c.id == this.data.classId);
          if (selectedClass) {
            this.setData({ selectedClass });
          }
        }

        this.checkCanSubmit();
      }
    } catch (error) {
      console.error('加载课程详情失败:', error);
    }
  },

  // 选择班级
  selectClass() {
    this.setData({
      showClassModal: true
    });
  },

  // 选中班级
  chooseClass(e) {
    const { class: selectedClass } = e.currentTarget.dataset;

    // 检查班级是否已满
    if (selectedClass.status !== 'enrolling' || selectedClass.current_students >= selectedClass.max_students) {
      wx.showToast({
        title: '该班级已满或停止招生',
        icon: 'none'
      });
      return;
    }

    this.setData({
      selectedClass,
      classId: selectedClass.id,
      showClassModal: false
    });

    this.checkCanSubmit();
  },

  // 关闭班级选择弹窗
  closeClassModal() {
    this.setData({
      showClassModal: false
    });
  },

  // 阻止冒泡
  stopPropagation() {},

  // 选择优惠
  selectDiscount() {
    wx.showToast({
      title: '暂无可用优惠',
      icon: 'none'
    });
  },

  // 输入备注
  inputRemarks(e) {
    this.setData({
      remarks: e.detail.value
    });
  },

  // 同意协议
  agreeChange(e) {
    const agreed = e.detail.value.includes('agree');
    this.setData({ agreed });
    this.checkCanSubmit();
  },

  // 显示协议
  showAgreement() {
    wx.showModal({
      title: '报名协议',
      content: '这里是报名协议内容...',
      showCancel: false
    });
  },

  // 去完善信息
  goToProfile() {
    wx.navigateTo({
      url: '/pages/profile/edit'
    });
  },

  // 检查是否可以提交
  checkCanSubmit() {
    const { selectedClass, agreed, userInfo } = this.data;

    const canSubmit = selectedClass &&
                      agreed &&
                      userInfo.real_name &&
                      userInfo.phone;

    this.setData({ canSubmit });
  },

  // 提交报名
  async submitEnrollment() {
    if (!this.data.canSubmit) {
      wx.showToast({
        title: '请完善信息',
        icon: 'none'
      });
      return;
    }

    try {
      wx.showLoading({
        title: '提交中...',
        mask: true
      });

      // 创建报名记录
      const enrollRes = await api.post('/enrollments', {
        courseId: this.data.courseId,
        classId: this.data.classId
      });

      wx.hideLoading();

      if (enrollRes.success) {
        const { enrollmentId, amount } = enrollRes.data;

        // 弹窗确认支付
        wx.showModal({
          title: '确认支付',
          content: `报名成功！\n需要支付 ¥${amount} 元`,
          confirmText: '立即支付',
          success: async (res) => {
            if (res.confirm) {
              // 调起支付
              const paySuccess = await this.processPay(enrollmentId, amount);

              if (paySuccess) {
                // 支付成功，跳转到报名详情
                wx.redirectTo({
                  url: `/pages/enrollment/detail?id=${enrollmentId}`
                });
              } else {
                // 支付失败，跳转到我的报名
                wx.showModal({
                  title: '支付失败',
                  content: '您可以在"我的报名"中继续完成支付',
                  success: (modalRes) => {
                    if (modalRes.confirm) {
                      wx.redirectTo({
                        url: '/pages/enrollment/list'
                      });
                    }
                  }
                });
              }
            } else {
              // 取消支付，跳转到我的报名
              wx.redirectTo({
                url: '/pages/enrollment/list'
              });
            }
          }
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('提交报名失败:', error);

      wx.showToast({
        title: error.message || '提交失败',
        icon: 'none'
      });
    }
  },

  // 处理支付
  async processPay(enrollmentId, amount) {
    try {
      const success = await payment.createPayment(
        'enrollment',
        enrollmentId,
        amount,
        'wechat'
      );

      return success;
    } catch (error) {
      console.error('支付失败:', error);
      return false;
    }
  }
});
