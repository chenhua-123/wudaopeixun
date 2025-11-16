const cron = require('node-cron');
const subscriptionController = require('../controllers/subscriptionController');

// 每月1号凌晨1点生成月度账单
cron.schedule('0 1 1 * *', async () => {
  console.log('[定时任务] 开始生成月度账单...');
  try {
    await subscriptionController.generateMonthlyBills();
    console.log('[定时任务] 月度账单生成完成');
  } catch (error) {
    console.error('[定时任务] 生成月度账单失败:', error);
  }
});

// 每天凌晨2点检查逾期账单
cron.schedule('0 2 * * *', async () => {
  console.log('[定时任务] 开始检查逾期账单...');
  try {
    await subscriptionController.checkOverdueBills();
    console.log('[定时任务] 逾期账单检查完成');
  } catch (error) {
    console.error('[定时任务] 检查逾期账单失败:', error);
  }
});

console.log('✓ 订阅管理定时任务已启动');

module.exports = {};
