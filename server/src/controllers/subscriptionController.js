const db = require('../config/database');
const moment = require('moment');

class SubscriptionController {
  // 创建新租户（商家注册）
  async createTenant(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const {
        companyName,
        contactPerson,
        contactPhone,
        email,
        address,
        subscriptionPlan = 'basic'
      } = req.body;

      // 生成租户唯一标识
      const tenantCode = `T${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

      // 获取套餐配置
      const [planSettings] = await connection.query(
        `SELECT setting_value FROM platform_settings WHERE setting_key = ?`,
        [`subscription_${subscriptionPlan}_fee`]
      );

      const monthlyFee = parseFloat(planSettings[0]?.setting_value || 299);

      const [maxStudentsSettings] = await connection.query(
        `SELECT setting_value FROM platform_settings WHERE setting_key = ?`,
        [`subscription_${subscriptionPlan}_max_students`]
      );

      const maxStudents = parseInt(maxStudentsSettings[0]?.setting_value || 100);

      // 创建租户
      const startDate = moment().format('YYYY-MM-DD HH:mm:ss');
      const endDate = moment().add(1, 'month').format('YYYY-MM-DD HH:mm:ss');

      const [result] = await connection.query(
        `INSERT INTO tenants (
          tenant_code, company_name, contact_person, contact_phone, email, address,
          subscription_plan, subscription_status, subscription_start_date, subscription_end_date,
          monthly_fee, max_students
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantCode, companyName, contactPerson, contactPhone, email, address,
          subscriptionPlan, 'active', startDate, endDate, monthlyFee, maxStudents
        ]
      );

      const tenantId = result.insertId;

      // 创建第一个月账单
      const billNo = `BILL${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      await connection.query(
        `INSERT INTO tenant_bills (
          tenant_id, bill_no, bill_type, amount, billing_period_start, billing_period_end,
          due_date, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantId, billNo, 'monthly_fee', monthlyFee,
          moment().format('YYYY-MM-DD'),
          moment().add(1, 'month').format('YYYY-MM-DD'),
          moment().add(1, 'month').format('YYYY-MM-DD HH:mm:ss'),
          'unpaid'
        ]
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: '租户创建成功',
        data: {
          tenantId,
          tenantCode,
          subscriptionEndDate: endDate
        }
      });
    } catch (error) {
      await connection.rollback();
      console.error('创建租户错误:', error);
      res.status(500).json({
        success: false,
        message: '创建租户失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 获取租户订阅信息
  async getTenantSubscription(req, res) {
    try {
      const tenantId = req.user.role === 'platform_admin'
        ? req.params.tenantId
        : req.user.tenantId;

      const [tenants] = await db.query(
        `SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL`,
        [tenantId]
      );

      if (tenants.length === 0) {
        return res.status(404).json({
          success: false,
          message: '租户不存在'
        });
      }

      // 获取账单列表
      const [bills] = await db.query(
        `SELECT * FROM tenant_bills WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 12`,
        [tenantId]
      );

      res.json({
        success: true,
        data: {
          tenant: tenants[0],
          bills
        }
      });
    } catch (error) {
      console.error('获取租户订阅信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取订阅信息失败'
      });
    }
  }

  // 暂停租户服务（欠费）
  async suspendTenant(req, res) {
    try {
      const { tenantId, reason } = req.body;

      await db.query(
        `UPDATE tenants SET subscription_status = ?, updated_at = NOW() WHERE id = ?`,
        ['suspended', tenantId]
      );

      // 记录操作日志
      await db.query(
        `INSERT INTO operation_logs (tenant_id, user_id, action, module, description, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [tenantId, req.user.userId, 'suspend_tenant', 'subscription', reason || '欠费暂停', req.ip]
      );

      res.json({
        success: true,
        message: '租户服务已暂停'
      });
    } catch (error) {
      console.error('暂停租户错误:', error);
      res.status(500).json({
        success: false,
        message: '暂停租户失败'
      });
    }
  }

  // 恢复租户服务
  async activateTenant(req, res) {
    try {
      const { tenantId } = req.body;

      // 检查是否有欠费
      const [tenants] = await db.query(
        `SELECT arrears FROM tenants WHERE id = ?`,
        [tenantId]
      );

      if (tenants[0].arrears > 0) {
        return res.status(400).json({
          success: false,
          message: '存在欠费，请先结清欠款'
        });
      }

      await db.query(
        `UPDATE tenants SET subscription_status = ?, updated_at = NOW() WHERE id = ?`,
        ['active', tenantId]
      );

      // 记录操作日志
      await db.query(
        `INSERT INTO operation_logs (tenant_id, user_id, action, module, description, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [tenantId, req.user.userId, 'activate_tenant', 'subscription', '恢复服务', req.ip]
      );

      res.json({
        success: true,
        message: '租户服务已恢复'
      });
    } catch (error) {
      console.error('恢复租户错误:', error);
      res.status(500).json({
        success: false,
        message: '恢复租户失败'
      });
    }
  }

  // 生成月度账单（定时任务调用）
  async generateMonthlyBills() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      // 获取所有活跃租户
      const [tenants] = await connection.query(
        `SELECT id, tenant_code, monthly_fee, subscription_plan FROM tenants
         WHERE subscription_status IN ('active', 'suspended') AND deleted_at IS NULL`
      );

      const now = moment();
      const nextMonth = moment().add(1, 'month');

      for (const tenant of tenants) {
        // 生成账单
        const billNo = `BILL${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

        await connection.query(
          `INSERT INTO tenant_bills (
            tenant_id, bill_no, bill_type, amount, billing_period_start, billing_period_end,
            due_date, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tenant.id, billNo, 'monthly_fee', tenant.monthly_fee,
            now.format('YYYY-MM-DD'),
            nextMonth.format('YYYY-MM-DD'),
            nextMonth.format('YYYY-MM-DD HH:mm:ss'),
            'unpaid'
          ]
        );
      }

      await connection.commit();
      console.log(`✓ 生成 ${tenants.length} 个租户的月度账单`);
    } catch (error) {
      await connection.rollback();
      console.error('生成月度账单错误:', error);
    } finally {
      connection.release();
    }
  }

  // 检查逾期账单（定时任务调用）
  async checkOverdueBills() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      // 查找逾期未付账单
      const [overdueBills] = await connection.query(
        `SELECT DISTINCT tenant_id, SUM(amount) as total_arrears
         FROM tenant_bills
         WHERE payment_status = 'unpaid' AND due_date < NOW()
         GROUP BY tenant_id`
      );

      for (const bill of overdueBills) {
        // 更新欠费金额
        await connection.query(
          `UPDATE tenants SET arrears = ?, subscription_status = 'suspended', updated_at = NOW()
           WHERE id = ?`,
          [bill.total_arrears, bill.tenant_id]
        );

        // 更新账单状态为逾期
        await connection.query(
          `UPDATE tenant_bills SET payment_status = 'overdue'
           WHERE tenant_id = ? AND payment_status = 'unpaid' AND due_date < NOW()`,
          [bill.tenant_id]
        );
      }

      await connection.commit();
      console.log(`✓ 处理 ${overdueBills.length} 个逾期租户`);
    } catch (error) {
      await connection.rollback();
      console.error('检查逾期账单错误:', error);
    } finally {
      connection.release();
    }
  }

  // 租户缴费
  async payBill(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { billId, paymentMethod, transactionId } = req.body;
      const tenantId = req.user.tenantId;

      // 查询账单
      const [bills] = await connection.query(
        `SELECT * FROM tenant_bills WHERE id = ? AND tenant_id = ?`,
        [billId, tenantId]
      );

      if (bills.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: '账单不存在'
        });
      }

      const bill = bills[0];

      if (bill.payment_status === 'paid') {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '账单已支付'
        });
      }

      // 更新账单状态
      await connection.query(
        `UPDATE tenant_bills SET
         payment_status = 'paid',
         payment_time = NOW(),
         payment_method = ?,
         transaction_id = ?
         WHERE id = ?`,
        [paymentMethod, transactionId, billId]
      );

      // 更新租户欠费和状态
      const [tenant] = await connection.query(
        `SELECT arrears FROM tenants WHERE id = ?`,
        [tenantId]
      );

      const newArrears = Math.max(0, tenant[0].arrears - bill.amount);

      await connection.query(
        `UPDATE tenants SET
         arrears = ?,
         subscription_status = CASE WHEN ? = 0 THEN 'active' ELSE subscription_status END,
         subscription_end_date = CASE WHEN ? = 0 THEN DATE_ADD(subscription_end_date, INTERVAL 1 MONTH) ELSE subscription_end_date END,
         updated_at = NOW()
         WHERE id = ?`,
        [newArrears, newArrears, newArrears, tenantId]
      );

      await connection.commit();

      res.json({
        success: true,
        message: '缴费成功'
      });
    } catch (error) {
      await connection.rollback();
      console.error('缴费错误:', error);
      res.status(500).json({
        success: false,
        message: '缴费失败'
      });
    } finally {
      connection.release();
    }
  }

  // 平台管理员获取所有租户列表
  async getAllTenants(req, res) {
    try {
      const { page = 1, limit = 10, status, search } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE deleted_at IS NULL';
      const params = [];

      if (status) {
        whereClause += ' AND subscription_status = ?';
        params.push(status);
      }

      if (search) {
        whereClause += ' AND (company_name LIKE ? OR tenant_code LIKE ? OR contact_phone LIKE ?)';
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern, searchPattern);
      }

      const [tenants] = await db.query(
        `SELECT * FROM tenants ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM tenants ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          tenants,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取租户列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取租户列表失败'
      });
    }
  }
}

module.exports = new SubscriptionController();
