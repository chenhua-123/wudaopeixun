// API 配置
const BASE_URL = 'https://your-domain.com/api/v1';

/**
 * 封装请求方法
 */
function request(url, method = 'GET', data = {}, showLoading = true) {
  const app = getApp();

  return new Promise((resolve, reject) => {
    if (showLoading) {
      wx.showLoading({
        title: '加载中...',
        mask: true
      });
    }

    const header = {
      'Content-Type': 'application/json'
    };

    // 添加token
    const token = app.getToken();
    if (token) {
      header['Authorization'] = `Bearer ${token}`;
    }

    wx.request({
      url: BASE_URL + url,
      method,
      data,
      header,
      success: (res) => {
        if (showLoading) {
          wx.hideLoading();
        }

        if (res.statusCode === 200) {
          const responseData = res.data;

          // 处理订阅过期或暂停
          if (responseData.code === 'SUBSCRIPTION_EXPIRED' ||
              responseData.code === 'SUBSCRIPTION_SUSPENDED' ||
              responseData.code === 'ARREARS_EXIST') {
            wx.showModal({
              title: '提示',
              content: responseData.message,
              showCancel: false,
              success() {
                wx.reLaunch({
                  url: '/pages/index/index'
                });
              }
            });
            reject(responseData);
            return;
          }

          resolve(responseData);
        } else if (res.statusCode === 401) {
          // token过期，重新登录
          wx.showToast({
            title: '登录已过期',
            icon: 'none'
          });

          app.logout();
          reject(res.data);
        } else if (res.statusCode === 403) {
          wx.showToast({
            title: res.data.message || '权限不足',
            icon: 'none'
          });
          reject(res.data);
        } else {
          wx.showToast({
            title: res.data.message || '请求失败',
            icon: 'none'
          });
          reject(res.data);
        }
      },
      fail: (error) => {
        if (showLoading) {
          wx.hideLoading();
        }

        wx.showToast({
          title: '网络错误',
          icon: 'none'
        });

        reject(error);
      }
    });
  });
}

/**
 * GET请求
 */
function get(url, data = {}, showLoading = true) {
  return request(url, 'GET', data, showLoading);
}

/**
 * POST请求
 */
function post(url, data = {}, showLoading = true) {
  return request(url, 'POST', data, showLoading);
}

/**
 * PUT请求
 */
function put(url, data = {}, showLoading = true) {
  return request(url, 'PUT', data, showLoading);
}

/**
 * DELETE请求
 */
function del(url, data = {}, showLoading = true) {
  return request(url, 'DELETE', data, showLoading);
}

/**
 * 上传文件
 */
function uploadFile(filePath, name = 'file') {
  const app = getApp();

  return new Promise((resolve, reject) => {
    wx.showLoading({
      title: '上传中...',
      mask: true
    });

    const token = app.getToken();

    wx.uploadFile({
      url: BASE_URL + '/upload',
      filePath,
      name,
      header: {
        'Authorization': `Bearer ${token}`
      },
      success: (res) => {
        wx.hideLoading();

        if (res.statusCode === 200) {
          const data = JSON.parse(res.data);
          resolve(data);
        } else {
          wx.showToast({
            title: '上传失败',
            icon: 'none'
          });
          reject(res);
        }
      },
      fail: (error) => {
        wx.hideLoading();
        wx.showToast({
          title: '上传失败',
          icon: 'none'
        });
        reject(error);
      }
    });
  });
}

module.exports = {
  get,
  post,
  put,
  del,
  uploadFile,
  BASE_URL
};
