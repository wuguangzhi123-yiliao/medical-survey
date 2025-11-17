import React, { useEffect, useState } from 'react'
import { App } from '@capacitor/app'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { PlatformUtil } from '../../utils/platform'

interface MobileWrapperProps {
  children: React.ReactNode
}

/**
 * 移动端包装组件
 * 处理 Capacitor 生命周期和原生功能
 */
const MobileWrapper: React.FC<MobileWrapperProps> = ({ children }) => {
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    // 仅在原生平台初始化
    if (!PlatformUtil.isNative()) {
      setIsReady(true)
      return
    }

    const initializeApp = async () => {
      try {
        console.log('🚀 初始化移动端应用...')

        // 配置状态栏
        if (PlatformUtil.isNative()) {
          try {
            await StatusBar.setStyle({ style: Style.Light })
            await StatusBar.setBackgroundColor({ color: '#3B82F6' })
            console.log('✅ 状态栏配置完成')
          } catch (error) {
            console.warn('⚠️ 状态栏配置失败:', error)
          }
        }

        // 添加后退按钮监听（Android）
        if (PlatformUtil.isAndroid()) {
          App.addListener('backButton', ({ canGoBack }) => {
            if (!canGoBack) {
              // 如果无法后退，则退出应用
              App.exitApp()
            } else {
              // 否则执行浏览器后退
              window.history.back()
            }
          })
          console.log('✅ Android 后退按钮监听已添加')
        }

        // 添加应用状态监听
        App.addListener('appStateChange', ({ isActive }) => {
          console.log('📱 应用状态变化:', isActive ? '活跃' : '后台')
        })

        // 隐藏启动画面
        setTimeout(async () => {
          try {
            await SplashScreen.hide()
            console.log('✅ 启动画面已隐藏')
          } catch (error) {
            console.warn('⚠️ 隐藏启动画面失败:', error)
          }
        }, 1000)

        setIsReady(true)
        console.log('✅ 移动端应用初始化完成')
      } catch (error) {
        console.error('❌ 移动端应用初始化失败:', error)
        setIsReady(true) // 即使失败也继续
      }
    }

    initializeApp()

    // 清理函数
    return () => {
      if (PlatformUtil.isNative()) {
        App.removeAllListeners()
      }
    }
  }, [])

  // Web 端或初始化完成后显示内容
  if (!isReady) {
    return (
      <div className="flex items-center justify-center h-screen bg-primary-600">
        <div className="text-center text-white">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p>正在加载...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export default MobileWrapper






