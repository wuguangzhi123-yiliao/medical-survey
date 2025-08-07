import React, { useState } from 'react'
import { 
  Users, 
  Plus, 
  Search, 
  Filter, 
  Edit, 
  Trash2, 
  Shield, 
  Mail,
  Calendar,
  Activity,
  MoreVertical,
  Eye,
  Ban,
  CheckCircle
} from 'lucide-react'

interface User {
  id: string
  name: string
  email: string
  role: 'admin' | 'manager' | 'viewer'
  status: 'active' | 'inactive' | 'banned'
  lastLogin: string
  createdAt: string
  submissionCount: number
  permissions: string[]
}

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([
    {
      id: '1',
      name: '管理员',
      email: 'admin@example.com',
      role: 'admin',
      status: 'active',
      lastLogin: '2024-01-21 10:30:00',
      createdAt: '2024-01-01 09:00:00',
      submissionCount: 0,
      permissions: ['all']
    },
    {
      id: '2',
      name: '张经理',
      email: 'zhang@example.com',
      role: 'manager',
      status: 'active',
      lastLogin: '2024-01-21 09:15:00',
      createdAt: '2024-01-05 14:20:00',
      submissionCount: 45,
      permissions: ['surveys', 'analytics', 'users']
    },
    {
      id: '3',
      name: '李分析师',
      email: 'li@example.com',
      role: 'viewer',
      status: 'active',
      lastLogin: '2024-01-20 16:45:00',
      createdAt: '2024-01-10 11:30:00',
      submissionCount: 23,
      permissions: ['surveys', 'analytics']
    },
    {
      id: '4',
      name: '王助理',
      email: 'wang@example.com',
      role: 'viewer',
      status: 'inactive',
      lastLogin: '2024-01-19 14:20:00',
      createdAt: '2024-01-15 16:45:00',
      submissionCount: 12,
      permissions: ['surveys']
    }
  ])

  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [showAddUser, setShowAddUser] = useState(false)
  const [filters, setFilters] = useState({
    search: '',
    role: 'all',
    status: 'all'
  })

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(filters.search.toLowerCase()) ||
                         user.email.toLowerCase().includes(filters.search.toLowerCase())
    const matchesRole = filters.role === 'all' || user.role === filters.role
    const matchesStatus = filters.status === 'all' || user.status === filters.status
    
    return matchesSearch && matchesRole && matchesStatus
  })

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return '超级管理员'
      case 'manager': return '管理员'
      case 'viewer': return '查看者'
      default: return role
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return '活跃'
      case 'inactive': return '非活跃'
      case 'banned': return '已禁用'
      default: return status
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'inactive': return 'bg-yellow-100 text-yellow-800'
      case 'banned': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const handleDeleteUser = (userId: string) => {
    if (confirm('确定要删除这个用户吗？')) {
      setUsers(prev => prev.filter(user => user.id !== userId))
    }
  }

  const handleToggleStatus = (userId: string) => {
    setUsers(prev => prev.map(user => 
      user.id === userId 
        ? { ...user, status: user.status === 'active' ? 'inactive' : 'active' as any }
        : user
    ))
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
          <p className="text-gray-600 mt-1">管理系统用户和权限设置</p>
        </div>
        
        <button
          onClick={() => setShowAddUser(true)}
          className="mt-4 sm:mt-0 btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>添加用户</span>
        </button>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card text-center">
          <Users className="w-8 h-8 text-blue-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{users.length}</div>
          <div className="text-sm text-gray-600">总用户数</div>
        </div>

        <div className="card text-center">
          <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">
            {users.filter(u => u.status === 'active').length}
          </div>
          <div className="text-sm text-gray-600">活跃用户</div>
        </div>

        <div className="card text-center">
          <Shield className="w-8 h-8 text-purple-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">
            {users.filter(u => u.role === 'admin').length}
          </div>
          <div className="text-sm text-gray-600">管理员</div>
        </div>

        <div className="card text-center">
          <Activity className="w-8 h-8 text-orange-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">
            {users.reduce((sum, u) => sum + u.submissionCount, 0)}
          </div>
          <div className="text-sm text-gray-600">总提交数</div>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          {/* 搜索框 */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索用户名或邮箱..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="input pl-10"
            />
          </div>

          {/* 筛选选项 */}
          <div className="flex items-center space-x-3">
            <select
              value={filters.role}
              onChange={(e) => setFilters(prev => ({ ...prev, role: e.target.value }))}
              className="input text-sm"
            >
              <option value="all">所有角色</option>
              <option value="admin">超级管理员</option>
              <option value="manager">管理员</option>
              <option value="viewer">查看者</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="input text-sm"
            >
              <option value="all">所有状态</option>
              <option value="active">活跃</option>
              <option value="inactive">非活跃</option>
              <option value="banned">已禁用</option>
            </select>
          </div>
        </div>
      </div>

      {/* 用户列表 */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  用户
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  角色
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  最后登录
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  提交数
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center mr-4">
                        <span className="text-sm font-medium text-gray-600">
                          {user.name.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{user.name}</div>
                        <div className="text-sm text-gray-500 flex items-center">
                          <Mail className="w-3 h-3 mr-1" />
                          {user.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      <Shield className="w-3 h-3 mr-1" />
                      {getRoleLabel(user.role)}
                    </span>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(user.status)}`}>
                      {getStatusLabel(user.status)}
                    </span>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm text-gray-900">
                      <Calendar className="w-4 h-4 text-gray-400 mr-1" />
                      {user.lastLogin}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {user.submissionCount}
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className="text-blue-600 hover:text-blue-800"
                        title="查看详情"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(user.id)}
                        className={`${user.status === 'active' ? 'text-yellow-600 hover:text-yellow-800' : 'text-green-600 hover:text-green-800'}`}
                        title={user.status === 'active' ? '禁用用户' : '启用用户'}
                      >
                        {user.status === 'active' ? <Ban className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                      </button>
                      
                      <button
                        type="button"
                        className="text-gray-600 hover:text-gray-800"
                        title="编辑用户"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      
                      <button
                        onClick={() => handleDeleteUser(user.id)}
                        className="text-red-600 hover:text-red-800"
                        title="删除用户"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">没有找到匹配的用户</p>
          </div>
        )}
      </div>

      {/* 用户详情弹窗 */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="text-lg font-semibold">用户详情</h3>
              <button
                onClick={() => setSelectedUser(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <div className="space-y-6">
                {/* 基本信息 */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">基本信息</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">姓名:</span>
                      <span className="ml-2 font-medium">{selectedUser.name}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">邮箱:</span>
                      <span className="ml-2">{selectedUser.email}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">角色:</span>
                      <span className="ml-2">{getRoleLabel(selectedUser.role)}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">状态:</span>
                      <span className="ml-2">{getStatusLabel(selectedUser.status)}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">创建时间:</span>
                      <span className="ml-2">{selectedUser.createdAt}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">最后登录:</span>
                      <span className="ml-2">{selectedUser.lastLogin}</span>
                    </div>
                  </div>
                </div>

                {/* 权限信息 */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">权限设置</h4>
                  <div className="space-y-2">
                    {selectedUser.permissions.map(permission => (
                      <span key={permission} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 mr-2">
                        {permission === 'all' ? '全部权限' : 
                         permission === 'surveys' ? '问卷管理' :
                         permission === 'analytics' ? '数据分析' :
                         permission === 'users' ? '用户管理' : permission}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 活动统计 */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">活动统计</h4>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="text-lg font-bold text-blue-600">{selectedUser.submissionCount}</div>
                      <div className="text-xs text-gray-600">问卷提交</div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="text-lg font-bold text-green-600">0</div>
                      <div className="text-xs text-gray-600">照片上传</div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="text-lg font-bold text-purple-600">0</div>
                      <div className="text-xs text-gray-600">登录次数</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end space-x-3">
              <button
                onClick={() => setSelectedUser(null)}
                className="btn-outline"
              >
                关闭
              </button>
              <button className="btn-primary">
                编辑用户
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserManagement
