import React, { useState } from 'react'
import { 
  Settings as SettingsIcon, 
  Save, 
  Download, 
  Upload, 
  Trash2,
  Plus,
  Edit,
  Eye,
  Shield,
  Database,
  Bell,
  Palette,
  Globe
} from 'lucide-react'

const Settings: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'general' | 'templates' | 'users' | 'backup' | 'logs'>('general')
  const [settings, setSettings] = useState({
    siteName: '问卷拍照应用',
    siteDescription: '专业的问卷调查和照片收集平台',
    maxFileSize: 10,
    allowedFileTypes: ['image/jpeg', 'image/png', 'image/webp'],
    autoBackup: true,
    backupInterval: 'daily',
    emailNotifications: true,
    storageLimit: 100
  })

  const tabs = [
    { id: 'general', label: '常规设置', icon: SettingsIcon },
    { id: 'templates', label: '问卷模板', icon: Edit },
    { id: 'users', label: '用户管理', icon: Shield },
    { id: 'backup', label: '备份恢复', icon: Database },
    { id: 'logs', label: '系统日志', icon: Eye }
  ]

  const handleSaveSettings = () => {
    console.log('保存设置:', settings)
    alert('设置已保存')
  }

  const renderGeneralSettings = () => (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">基本设置</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              网站名称
            </label>
            <input
              type="text"
              value={settings.siteName}
              onChange={(e) => setSettings(prev => ({ ...prev, siteName: e.target.value }))}
              className="input"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              网站描述
            </label>
            <input
              type="text"
              value={settings.siteDescription}
              onChange={(e) => setSettings(prev => ({ ...prev, siteDescription: e.target.value }))}
              className="input"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">文件上传设置</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              最大文件大小 (MB)
            </label>
            <input
              type="number"
              value={settings.maxFileSize}
              onChange={(e) => setSettings(prev => ({ ...prev, maxFileSize: Number(e.target.value) }))}
              className="input"
              min="1"
              max="100"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              存储限制 (GB)
            </label>
            <input
              type="number"
              value={settings.storageLimit}
              onChange={(e) => setSettings(prev => ({ ...prev, storageLimit: Number(e.target.value) }))}
              className="input"
              min="10"
              max="1000"
            />
          </div>
        </div>
        
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            允许的文件类型
          </label>
          <div className="space-y-2">
            {['image/jpeg', 'image/png', 'image/webp', 'image/gif'].map(type => (
              <label key={type} className="flex items-center">
                <input
                  type="checkbox"
                  checked={settings.allowedFileTypes.includes(type)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSettings(prev => ({ 
                        ...prev, 
                        allowedFileTypes: [...prev.allowedFileTypes, type] 
                      }))
                    } else {
                      setSettings(prev => ({ 
                        ...prev, 
                        allowedFileTypes: prev.allowedFileTypes.filter(t => t !== type) 
                      }))
                    }
                  }}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 mr-2"
                />
                <span className="text-sm text-gray-700">{type}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">通知设置</h3>
        <div className="space-y-4">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={settings.emailNotifications}
              onChange={(e) => setSettings(prev => ({ ...prev, emailNotifications: e.target.checked }))}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 mr-3"
            />
            <div>
              <span className="text-sm font-medium text-gray-900">邮件通知</span>
              <p className="text-xs text-gray-500">接收系统重要通知和报告</p>
            </div>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={settings.autoBackup}
              onChange={(e) => setSettings(prev => ({ ...prev, autoBackup: e.target.checked }))}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 mr-3"
            />
            <div>
              <span className="text-sm font-medium text-gray-900">自动备份</span>
              <p className="text-xs text-gray-500">定期自动备份系统数据</p>
            </div>
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSaveSettings}
          className="btn-primary flex items-center space-x-2"
        >
          <Save className="w-4 h-4" />
          <span>保存设置</span>
        </button>
      </div>
    </div>
  )

  const renderTemplateSettings = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900">问卷模板管理</h3>
        <button type="button" className="btn-primary flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>新建模板</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          { id: 1, name: '客户满意度调查', description: '标准的客户满意度调查模板', questions: 12, usage: 45 },
          { id: 2, name: '产品反馈收集', description: '收集用户对产品的反馈意见', questions: 8, usage: 32 },
          { id: 3, name: '员工满意度调查', description: '企业内部员工满意度调查', questions: 15, usage: 18 },
          { id: 4, name: '活动效果评估', description: '评估活动举办效果和参与体验', questions: 10, usage: 27 }
        ].map(template => (
          <div key={template.id} className="card">
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">{template.name}</h4>
                <p className="text-sm text-gray-600 mt-1">{template.description}</p>
              </div>
              <div className="flex space-x-1">
                <button type="button" className="p-1 text-gray-400 hover:text-gray-600">
                  <Eye className="w-4 h-4" />
                </button>
                <button type="button" className="p-1 text-gray-400 hover:text-gray-600">
                  <Edit className="w-4 h-4" />
                </button>
                <button type="button" className="p-1 text-gray-400 hover:text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="flex justify-between text-sm text-gray-500">
              <span>{template.questions} 个问题</span>
              <span>使用 {template.usage} 次</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const renderUserSettings = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900">用户权限管理</h3>
        <button className="btn-primary flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>添加用户</span>
        </button>
      </div>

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
                  最后登录
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {[
                { id: 1, name: '管理员', email: 'admin@example.com', role: '超级管理员', lastLogin: '2024-01-21 10:30', status: 'active' },
                { id: 2, name: '张经理', email: 'zhang@example.com', role: '管理员', lastLogin: '2024-01-21 09:15', status: 'active' },
                { id: 3, name: '李分析师', email: 'li@example.com', role: '分析师', lastLogin: '2024-01-20 16:45', status: 'active' },
                { id: 4, name: '王助理', email: 'wang@example.com', role: '查看者', lastLogin: '2024-01-19 14:20', status: 'inactive' }
              ].map(user => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center mr-3">
                        <span className="text-sm font-medium text-gray-600">
                          {user.name.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{user.name}</div>
                        <div className="text-sm text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {user.lastLogin}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      user.status === 'active' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {user.status === 'active' ? '活跃' : '非活跃'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button className="text-blue-600 hover:text-blue-800">编辑</button>
                      <button className="text-red-600 hover:text-red-800">删除</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )

  const renderBackupSettings = () => (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">数据备份与恢复</h3>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h4 className="font-medium text-gray-900 mb-4">创建备份</h4>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                备份类型
              </label>
              <select className="input">
                <option>完整备份</option>
                <option>仅数据备份</option>
                <option>仅配置备份</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                备份描述
              </label>
              <input
                type="text"
                placeholder="输入备份描述..."
                className="input"
              />
            </div>
            
            <button className="btn-primary w-full flex items-center justify-center space-x-2">
              <Download className="w-4 h-4" />
              <span>创建备份</span>
            </button>
          </div>
        </div>

        <div className="card">
          <h4 className="font-medium text-gray-900 mb-4">恢复数据</h4>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                选择备份文件
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600">点击或拖拽备份文件到此处</p>
                <input type="file" className="hidden" accept=".zip,.sql" />
              </div>
            </div>
            
            <button type="button" className="btn-outline w-full flex items-center justify-center space-x-2">
              <Upload className="w-4 h-4" />
              <span>恢复数据</span>
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <h4 className="font-medium text-gray-900 mb-4">备份历史</h4>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  文件名
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  大小
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  创建时间
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  类型
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {[
                { name: 'backup_20240121_full.zip', size: '45.2 MB', date: '2024-01-21 02:00', type: '完整备份' },
                { name: 'backup_20240120_data.zip', size: '32.1 MB', date: '2024-01-20 02:00', type: '数据备份' },
                { name: 'backup_20240119_full.zip', size: '43.8 MB', date: '2024-01-19 02:00', type: '完整备份' }
              ].map((backup, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {backup.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {backup.size}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {backup.date}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                      {backup.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button className="text-blue-600 hover:text-blue-800">下载</button>
                      <button className="text-green-600 hover:text-green-800">恢复</button>
                      <button className="text-red-600 hover:text-red-800">删除</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )

  const renderSystemLogs = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900">系统日志</h3>
        <div className="flex space-x-3">
          <select className="input text-sm">
            <option>所有级别</option>
            <option>错误</option>
            <option>警告</option>
            <option>信息</option>
          </select>
          <button className="btn-outline text-sm">清空日志</button>
        </div>
      </div>

      <div className="card">
        <div className="space-y-3">
          {[
            { time: '2024-01-21 14:30:25', level: 'info', message: '用户登录成功', user: 'admin@example.com' },
            { time: '2024-01-21 14:25:12', level: 'warning', message: '存储空间使用率达到80%', user: 'system' },
            { time: '2024-01-21 14:20:08', level: 'info', message: '问卷提交成功', user: 'user123' },
            { time: '2024-01-21 14:15:33', level: 'error', message: '照片上传失败', user: 'user456' },
            { time: '2024-01-21 14:10:45', level: 'info', message: '自动备份完成', user: 'system' }
          ].map((log, index) => (
            <div key={index} className="flex items-center space-x-4 py-2 border-b border-gray-100 last:border-b-0">
              <span className="text-xs text-gray-500 w-32">{log.time}</span>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full w-16 justify-center ${
                log.level === 'error' ? 'bg-red-100 text-red-800' :
                log.level === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                'bg-green-100 text-green-800'
              }`}>
                {log.level === 'error' ? '错误' : log.level === 'warning' ? '警告' : '信息'}
              </span>
              <span className="flex-1 text-sm text-gray-900">{log.message}</span>
              <span className="text-xs text-gray-500 w-24">{log.user}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">系统设置</h1>
        <p className="text-gray-600 mt-1">管理系统配置和维护选项</p>
      </div>

      {/* 标签页导航 */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* 标签页内容 */}
      <div>
        {activeTab === 'general' && renderGeneralSettings()}
        {activeTab === 'templates' && renderTemplateSettings()}
        {activeTab === 'users' && renderUserSettings()}
        {activeTab === 'backup' && renderBackupSettings()}
        {activeTab === 'logs' && renderSystemLogs()}
      </div>
    </div>
  )
}

export default Settings
