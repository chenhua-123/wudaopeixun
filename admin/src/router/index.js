import { createRouter, createWebHistory } from 'vue-router'
import store from '@/store'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { title: '登录' }
  },
  {
    path: '/',
    component: () => import('@/layout/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '数据概览', icon: 'Odometer' }
      },
      {
        path: 'courses',
        name: 'Courses',
        component: () => import('@/views/courses/List.vue'),
        meta: { title: '课程管理', icon: 'Reading' }
      },
      {
        path: 'courses/create',
        name: 'CourseCreate',
        component: () => import('@/views/courses/Edit.vue'),
        meta: { title: '创建课程', hidden: true }
      },
      {
        path: 'courses/edit/:id',
        name: 'CourseEdit',
        component: () => import('@/views/courses/Edit.vue'),
        meta: { title: '编辑课程', hidden: true }
      },
      {
        path: 'classes',
        name: 'Classes',
        component: () => import('@/views/classes/List.vue'),
        meta: { title: '班级管理', icon: 'School' }
      },
      {
        path: 'classes/create',
        name: 'ClassCreate',
        component: () => import('@/views/classes/Edit.vue'),
        meta: { title: '创建班级', hidden: true }
      },
      {
        path: 'classes/:id',
        name: 'ClassDetail',
        component: () => import('@/views/classes/Detail.vue'),
        meta: { title: '班级详情', hidden: true }
      },
      {
        path: 'schedules',
        name: 'Schedules',
        component: () => import('@/views/schedules/Calendar.vue'),
        meta: { title: '课程表', icon: 'Calendar' }
      },
      {
        path: 'enrollments',
        name: 'Enrollments',
        component: () => import('@/views/enrollments/List.vue'),
        meta: { title: '报名管理', icon: 'Document' }
      },
      {
        path: 'enrollments/:id',
        name: 'EnrollmentDetail',
        component: () => import('@/views/enrollments/Detail.vue'),
        meta: { title: '报名详情', hidden: true }
      },
      {
        path: 'coaches',
        name: 'Coaches',
        component: () => import('@/views/coaches/List.vue'),
        meta: { title: '教练管理', icon: 'User' }
      },
      {
        path: 'coaches/create',
        name: 'CoachCreate',
        component: () => import('@/views/coaches/Edit.vue'),
        meta: { title: '添加教练', hidden: true }
      },
      {
        path: 'students',
        name: 'Students',
        component: () => import('@/views/students/List.vue'),
        meta: { title: '学员管理', icon: 'UserFilled' }
      },
      {
        path: 'attendance',
        name: 'Attendance',
        component: () => import('@/views/attendance/List.vue'),
        meta: { title: '考勤管理', icon: 'Checked' }
      },
      {
        path: 'subscription',
        name: 'Subscription',
        component: () => import('@/views/subscription/Index.vue'),
        meta: { title: '订阅管理', icon: 'Coin' }
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/Settings.vue'),
        meta: { title: '系统设置', icon: 'Setting' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
})

// 路由守卫
router.beforeEach((to, from, next) => {
  const token = store.state.token

  if (to.path === '/login') {
    if (token) {
      next('/')
    } else {
      next()
    }
  } else {
    if (token) {
      next()
    } else {
      next('/login')
    }
  }
})

export default router
