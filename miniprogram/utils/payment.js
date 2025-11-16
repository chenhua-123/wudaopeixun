const api = require('./api');

/**
 * 发起支付
 * @param {String} orderType - 订单类型: enrollment, renewal, other
 * @param {Number} relatedId - 关联ID（报名ID等）
 * @param {Number} amount - 金额
 * @param {String} paymentMethod - 支付方式: wechat, alipay
 */
async function createPayment(orderType, relatedId, amount, paymentMethod = 'wechat') {
  try {
    // 创建支付订单
    const res = await api.post('/payment/create', {
      orderType,
      relatedId,
      amount,
      paymentMethod
    });

    if (!res.success) {
      throw new Error(res.message || '创建订单失败');
    }

    const { orderNo, paymentData } = res.data;

    // 调起微信支付
    if (paymentMethod === 'wechat') {
      return await wxPay(orderNo, paymentData);
    } else if (paymentMethod === 'alipay') {
      // 支付宝支付
      wx.showToast({
        title: '暂不支持支付宝支付',
        icon: 'none'
      });
      return false;
    }
  } catch (error) {
    console.error('支付错误:', error);
    wx.showToast({
      title: error.message || '支付失败',
      icon: 'none'
    });
    return false;
  }
}

/**
 * 微信支付
 */
function wxPay(orderNo, paymentData) {
  return new Promise((resolve, reject) => {
    wx.requestPayment({
      timeStamp: paymentData.timeStamp,
      nonceStr: paymentData.nonceStr,
      package: paymentData.package,
      signType: paymentData.signType,
      paySign: paymentData.paySign,
      success: async (res) => {
        console.log('支付成功:', res);

        // 等待一下再查询订单状态
        await sleep(1000);

        // 查询订单状态
        const success = await checkPaymentStatus(orderNo);

        if (success) {
          wx.showToast({
            title: '支付成功',
            icon: 'success'
          });
          resolve(true);
        } else {
          wx.showToast({
            title: '支付确认中...',
            icon: 'none'
          });
          resolve(true); // 即使查询失败，也认为支付成功，后台会处理
        }
      },
      fail: (error) => {
        console.error('支付失败:', error);

        if (error.errMsg === 'requestPayment:fail cancel') {
          wx.showToast({
            title: '已取消支付',
            icon: 'none'
          });
        } else {
          wx.showToast({
            title: '支付失败',
            icon: 'none'
          });
        }

        reject(error);
      }
    });
  });
}

/**
 * 查询支付状态
 */
async function checkPaymentStatus(orderNo, maxRetry = 3) {
  for (let i = 0; i < maxRetry; i++) {
    try {
      const res = await api.get(`/payment/orders/${orderNo}`, {}, false);

      if (res.success && res.data) {
        if (res.data.payment_status === 'success') {
          return true;
        } else if (res.data.payment_status === 'failed') {
          return false;
        }
      }

      // 等待一秒后重试
      if (i < maxRetry - 1) {
        await sleep(1000);
      }
    } catch (error) {
      console.error('查询支付状态失败:', error);
      if (i === maxRetry - 1) {
        return false;
      }
    }
  }

  return false;
}

/**
 * 延迟函数
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  createPayment,
  checkPaymentStatus
};
