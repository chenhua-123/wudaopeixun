<template>
  <div class="dashboard">
    <!-- 订阅状态警告 -->
    <el-alert
      v-if="!isSubscriptionActive"
      :title="subscriptionAlert.title"
      :type="subscriptionAlert.type"
      :description="subscriptionAlert.description"
      show-icon
      :closable="false"
      class="subscription-alert"
    />

    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stats-row">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #ecf5ff; color: #409eff;">
            <el-icon :size="32"><User /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">学员总数</div>
            <div class="stat-value">{{ stats.totalStudents }}</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #f0f9ff; color: #67c23a;">
            <el-icon :size="32"><Reading /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">课程总数</div>
            <div class="stat-value">{{ stats.totalCourses }}</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #fef0f0; color: #f56c6c;">
            <el-icon :size="32"><Document /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">本月报名</div>
            <div class="stat-value">{{ stats.monthlyEnrollments }}</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #f4f4f5; color: #e6a23c;">
            <el-icon :size="32"><Coin /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">本月收入</div>
            <div class="stat-value">¥{{ stats.monthlyRevenue }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表区域 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>报名趋势</span>
          </template>
          <div ref="enrollmentChartRef" style="height: 300px;"></div>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card>
          <template #header>
            <span>收入统计</span>
          </template>
          <div ref="revenueChartRef" style="height: 300px;"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 快捷操作 -->
    <el-row :gutter="20" class="action-row">
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>待处理事项</span>
          </template>
          <el-empty v-if="todos.length === 0" description="暂无待处理事项" />
          <div v-else class="todo-list">
            <div v-for="todo in todos" :key="todo.id" class="todo-item">
              <el-icon><Warning /></el-icon>
              <span>{{ todo.content }}</span>
              <el-button type="primary" size="small" text @click="handleTodo(todo)">
                处理
              </el-button>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card>
          <template #header>
            <span>最新报名</span>
          </template>
          <el-empty v-if="recentEnrollments.length === 0" description="暂无报名记录" />
          <div v-else class="enrollment-list">
            <div v-for="item in recentEnrollments" :key="item.id" class="enrollment-item">
              <div class="enrollment-info">
                <div class="student-name">{{ item.student_name }}</div>
                <div class="course-name">{{ item.course_name }}</div>
              </div>
              <div class="enrollment-time">{{ formatTime(item.enrollment_date) }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import request from '@/utils/request'
import * as echarts from 'echarts'
import dayjs from 'dayjs'

const store = useStore()
const router = useRouter()

const enrollmentChartRef = ref(null)
const revenueChartRef = ref(null)

const stats = reactive({
  totalStudents: 0,
  totalCourses: 0,
  monthlyEnrollments: 0,
  monthlyRevenue: 0
})

const todos = ref([])
const recentEnrollments = ref([])

const isSubscriptionActive = computed(() => store.getters.isSubscriptionActive)

const subscriptionAlert = computed(() => {
  const status = store.getters.subscriptionStatus

  const alerts = {
    suspended: {
      title: '账户已暂停',
      type: 'error',
      description: '您的账户因欠费已被暂停，请及时缴费以恢复服务'
    },
    expired: {
      title: '订阅已过期',
      type: 'warning',
      description: '您的订阅已过期，请续费以继续使用服务'
    }
  }

  return alerts[status] || { title: '', type: 'info', description: '' }
})

onMounted(() => {
  loadStats()
  loadRecentEnrollments()
  initCharts()
})

const loadStats = async () => {
  try {
    // 这里应该调用实际的统计API
    // 暂时使用模拟数据
    stats.totalStudents = 156
    stats.totalCourses = 12
    stats.monthlyEnrollments = 28
    stats.monthlyRevenue = 15600
  } catch (error) {
    console.error('加载统计数据失败:', error)
  }
}

const loadRecentEnrollments = async () => {
  try {
    const res = await request.get('/manage/enrollments', {
      params: { page: 1, limit: 5 }
    })

    if (res.success) {
      recentEnrollments.value = res.data.enrollments
    }
  } catch (error) {
    console.error('加载报名记录失败:', error)
  }
}

const initCharts = () => {
  // 报名趋势图
  const enrollmentChart = echarts.init(enrollmentChartRef.value)
  enrollmentChart.setOption({
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: ['1月', '2月', '3月', '4月', '5月', '6月']
    },
    yAxis: { type: 'value' },
    series: [{
      data: [15, 23, 28, 32, 38, 45],
      type: 'line',
      smooth: true,
      areaStyle: { opacity: 0.3 }
    }]
  })

  // 收入统计图
  const revenueChart = echarts.init(revenueChartRef.value)
  revenueChart.setOption({
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: ['1月', '2月', '3月', '4月', '5月', '6月']
    },
    yAxis: { type: 'value' },
    series: [{
      data: [8500, 12300, 15600, 18900, 21200, 24500],
      type: 'bar',
      itemStyle: { color: '#67c23a' }
    }]
  })
}

const formatTime = (time) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm')
}

const handleTodo = (todo) => {
  // 处理待办事项
  console.log('处理待办:', todo)
}
</script>

<style scoped lang="scss">
.dashboard {
  padding: 20px;
}

.subscription-alert {
  margin-bottom: 20px;
}

.stats-row {
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  align-items: center;

  .stat-icon {
    width: 60px;
    height: 60px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 15px;
  }

  .stat-content {
    flex: 1;

    .stat-label {
      font-size: 14px;
      color: #909399;
      margin-bottom: 5px;
    }

    .stat-value {
      font-size: 24px;
      font-weight: bold;
      color: #303133;
    }
  }
}

.chart-row {
  margin-bottom: 20px;
}

.todo-list, .enrollment-list {
  .todo-item, .enrollment-item {
    display: flex;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid #f0f0f0;

    &:last-child {
      border-bottom: none;
    }
  }

  .todo-item {
    span {
      flex: 1;
      margin-left: 10px;
    }
  }

  .enrollment-item {
    .enrollment-info {
      flex: 1;

      .student-name {
        font-weight: bold;
        margin-bottom: 5px;
      }

      .course-name {
        font-size: 12px;
        color: #909399;
      }
    }

    .enrollment-time {
      font-size: 12px;
      color: #909399;
    }
  }
}
</style>
