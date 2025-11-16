const db = require('../config/database');
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const xml2js = require('xml2js');

class PaymentController {
  // 创建支付订单
  async createPaymentOrder(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { orderType, relatedId, amount, paymentMethod } = req.body;
      const userId = req.user.userId;
      const tenantId = req.user.tenantId;

      // 生成订单号
      const orderNo = `PAY${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

      // 创建支付订单
      const [result] = await connection.query(
        `INSERT INTO payment_orders (
          tenant_id, order_no, user_id, order_type, related_id, amount, payment_method, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [tenantId, orderNo, userId, orderType, relatedId, amount, paymentMethod, 'pending']
      );

      const orderId = result.insertId;

      await connection.commit();

      // 根据支付方式调起支付
      let paymentData = null;
      if (paymentMethod === 'wechat') {
        paymentData = await this.createWechatPayment(orderId, orderNo, amount, userId);
      } else if (paymentMethod === 'alipay') {
        paymentData = await this.createAlipayPayment(orderId, orderNo, amount);
      }

      res.json({
        success: true,
        message: '订单创建成功',
        data: {
          orderId,
          orderNo,
          paymentData
        }
      });
    } catch (error) {
      await connection.rollback();
      console.error('创建支付订单错误:', error);
      res.status(500).json({
        success: false,
        message: '创建订单失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 微信支付 - 统一下单
  async createWechatPayment(orderId, orderNo, amount, userId) {
    try {
      // 获取用户openid
      const [users] = await db.query(
        'SELECT openid FROM users WHERE id = ?',
        [userId]
      );

      if (!users[0] || !users[0].openid) {
        throw new Error('用户openid不存在');
      }

      const openid = users[0].openid;

      // 微信支付参数
      const params = {
        appid: process.env.WECHAT_APPID,
        mch_id: process.env.WECHAT_PAY_MCHID,
        nonce_str: this.generateNonceStr(),
        body: '舞蹈课程报名费',
        out_trade_no: orderNo,
        total_fee: Math.floor(amount * 100), // 转换为分
        spbill_create_ip: '127.0.0.1',
        notify_url: process.env.WECHAT_PAY_NOTIFY_URL,
        trade_type: 'JSAPI',
        openid: openid
      };

      // 生成签名
      params.sign = this.generateWechatSign(params);

      // 转换为XML
      const xml = this.buildXml(params);

      // 调用微信统一下单API
      const response = await axios.post('https://api.mch.weixin.qq.com/pay/unifiedorder', xml, {
        headers: { 'Content-Type': 'application/xml' }
      });

      // 解析返回的XML
      const result = await this.parseXml(response.data);

      if (result.return_code !== 'SUCCESS' || result.result_code !== 'SUCCESS') {
        throw new Error(result.return_msg || result.err_code_des || '微信支付下单失败');
      }

      // 保存prepay_id
      await db.query(
        'UPDATE payment_orders SET prepay_id = ?, payment_status = ? WHERE id = ?',
        [result.prepay_id, 'paying', orderId]
      );

      // 生成小程序支付参数
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonceStr = this.generateNonceStr();
      const packageStr = `prepay_id=${result.prepay_id}`;

      const paySign = this.generateWechatPaySign({
        appId: process.env.WECHAT_APPID,
        timeStamp: timestamp,
        nonceStr: nonceStr,
        package: packageStr,
        signType: 'MD5'
      });

      return {
        timeStamp: timestamp,
        nonceStr: nonceStr,
        package: packageStr,
        signType: 'MD5',
        paySign: paySign
      };
    } catch (error) {
      console.error('微信支付下单错误:', error);
      throw error;
    }
  }

  // 支付宝支付
  async createAlipayPayment(orderId, orderNo, amount) {
    try {
      // 支付宝小程序支付参数
      const params = {
        app_id: process.env.ALIPAY_APPID,
        method: 'alipay.trade.create',
        charset: 'utf-8',
        sign_type: 'RSA2',
        timestamp: new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
        version: '1.0',
        notify_url: process.env.ALIPAY_NOTIFY_URL,
        biz_content: JSON.stringify({
          out_trade_no: orderNo,
          total_amount: amount.toFixed(2),
          subject: '舞蹈课程报名费',
          product_code: 'QUICK_MSECURITY_PAY',
          timeout_express: '30m'
        })
      };

      // 生成签名
      params.sign = this.generateAlipaySign(params);

      await db.query(
        'UPDATE payment_orders SET payment_status = ? WHERE id = ?',
        ['paying', orderId]
      );

      return {
        alipayParams: params
      };
    } catch (error) {
      console.error('支付宝支付下单错误:', error);
      throw error;
    }
  }

  // 微信支付回调
  async wechatPayNotify(req, res) {
    try {
      const xml = req.body;
      const data = await this.parseXml(xml);

      // 验证签名
      const sign = data.sign;
      delete data.sign;
      const calculatedSign = this.generateWechatSign(data);

      if (sign !== calculatedSign) {
        console.error('微信支付回调签名验证失败');
        return res.send(this.buildXml({
          return_code: 'FAIL',
          return_msg: '签名验证失败'
        }));
      }

      if (data.return_code === 'SUCCESS' && data.result_code === 'SUCCESS') {
        await this.handlePaymentSuccess(data.out_trade_no, data.transaction_id, 'wechat', data);
      }

      res.send(this.buildXml({
        return_code: 'SUCCESS',
        return_msg: 'OK'
      }));
    } catch (error) {
      console.error('微信支付回调错误:', error);
      res.send(this.buildXml({
        return_code: 'FAIL',
        return_msg: error.message
      }));
    }
  }

  // 支付宝支付回调
  async alipayNotify(req, res) {
    try {
      const params = req.body;

      // 验证签名
      const sign = params.sign;
      delete params.sign;
      delete params.sign_type;

      const isValid = this.verifyAlipaySign(params, sign);

      if (!isValid) {
        console.error('支付宝回调签名验证失败');
        return res.send('fail');
      }

      if (params.trade_status === 'TRADE_SUCCESS') {
        await this.handlePaymentSuccess(params.out_trade_no, params.trade_no, 'alipay', params);
      }

      res.send('success');
    } catch (error) {
      console.error('支付宝回调错误:', error);
      res.send('fail');
    }
  }

  // 处理支付成功
  async handlePaymentSuccess(orderNo, transactionId, paymentMethod, callbackData) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      // 查询订单
      const [orders] = await connection.query(
        'SELECT * FROM payment_orders WHERE order_no = ?',
        [orderNo]
      );

      if (orders.length === 0) {
        throw new Error('订单不存在');
      }

      const order = orders[0];

      // 防止重复回调
      if (order.payment_status === 'success') {
        await connection.commit();
        return;
      }

      // 更新订单状态
      await connection.query(
        `UPDATE payment_orders SET
         payment_status = 'success',
         transaction_id = ?,
         pay_time = NOW(),
         notify_time = NOW(),
         callback_data = ?
         WHERE order_no = ?`,
        [transactionId, JSON.stringify(callbackData), orderNo]
      );

      // 根据订单类型处理业务逻辑
      if (order.order_type === 'enrollment') {
        // 更新报名记录
        await connection.query(
          `UPDATE enrollments SET
           payment_status = 'paid',
           paid_amount = paid_amount + ?,
           status = 'confirmed'
           WHERE id = ?`,
          [order.amount, order.related_id]
        );

        // 增加班级学员数
        const [enrollments] = await connection.query(
          'SELECT class_id FROM enrollments WHERE id = ?',
          [order.related_id]
        );

        if (enrollments[0].class_id) {
          await connection.query(
            'UPDATE classes SET current_students = current_students + 1 WHERE id = ?',
            [enrollments[0].class_id]
          );
        }
      }

      await connection.commit();
      console.log(`✓ 订单 ${orderNo} 支付成功处理完成`);
    } catch (error) {
      await connection.rollback();
      console.error('处理支付成功回调错误:', error);
      throw error;
    } finally {
      connection.release();
    }
  }

  // 查询订单状态
  async queryOrderStatus(req, res) {
    try {
      const { orderNo } = req.params;
      const userId = req.user.userId;

      const [orders] = await db.query(
        'SELECT * FROM payment_orders WHERE order_no = ? AND user_id = ?',
        [orderNo, userId]
      );

      if (orders.length === 0) {
        return res.status(404).json({
          success: false,
          message: '订单不存在'
        });
      }

      res.json({
        success: true,
        data: orders[0]
      });
    } catch (error) {
      console.error('查询订单状态错误:', error);
      res.status(500).json({
        success: false,
        message: '查询失败'
      });
    }
  }

  // 工具函数 - 生成随机字符串
  generateNonceStr() {
    return crypto.randomBytes(16).toString('hex');
  }

  // 工具函数 - 生成微信支付签名
  generateWechatSign(params) {
    const keys = Object.keys(params).sort();
    const stringA = keys.map(key => `${key}=${params[key]}`).join('&');
    const stringSignTemp = `${stringA}&key=${process.env.WECHAT_PAY_API_KEY}`;
    return crypto.createHash('md5').update(stringSignTemp).digest('hex').toUpperCase();
  }

  // 工具函数 - 生成微信小程序支付签名
  generateWechatPaySign(params) {
    const keys = Object.keys(params).sort();
    const stringA = keys.map(key => `${key}=${params[key]}`).join('&');
    const stringSignTemp = `${stringA}&key=${process.env.WECHAT_PAY_API_KEY}`;
    return crypto.createHash('md5').update(stringSignTemp).digest('hex').toUpperCase();
  }

  // 工具函数 - 生成支付宝签名
  generateAlipaySign(params) {
    const keys = Object.keys(params).sort();
    const stringA = keys.map(key => `${key}=${params[key]}`).join('&');
    const sign = crypto.createSign('RSA-SHA256');
    sign.update(stringA);
    return sign.sign(process.env.ALIPAY_PRIVATE_KEY, 'base64');
  }

  // 工具函数 - 验证支付宝签名
  verifyAlipaySign(params, sign) {
    const keys = Object.keys(params).sort();
    const stringA = keys.map(key => `${key}=${params[key]}`).join('&');
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(stringA);
    return verify.verify(process.env.ALIPAY_PUBLIC_KEY, sign, 'base64');
  }

  // 工具函数 - 构建XML
  buildXml(obj) {
    let xml = '<xml>';
    for (const key in obj) {
      if (obj[key] !== undefined && obj[key] !== null) {
        xml += `<${key}><![CDATA[${obj[key]}]]></${key}>`;
      }
    }
    xml += '</xml>';
    return xml;
  }

  // 工具函数 - 解析XML
  async parseXml(xml) {
    const parser = new xml2js.Parser({ explicitArray: false, ignoreAttrs: true });
    const result = await parser.parseStringPromise(xml);
    return result.xml;
  }
}

module.exports = new PaymentController();
