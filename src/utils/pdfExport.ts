import { SubmittedSurvey, generateDisplayIdentifier, generateFileSafeIdentifier, extractNameFromResponses } from './localStorage'

// 打印页面类型
type PrintPageType = 'survey-detail' | 'survey-list' | 'statistics' | 'dashboard' | 'analytics'

// 打印配置接口
interface PrintOptions {
  pageType?: PrintPageType
  title?: string
}

// 添加打印样式到页面
const addPrintStyles = (pageType: PrintPageType): void => {
  const printStyleId = 'page-print-styles'
  let printStyle = document.getElementById(printStyleId) as HTMLStyleElement

  if (!printStyle) {
    printStyle = document.createElement('style')
    printStyle.id = printStyleId
    document.head.appendChild(printStyle)
  }

  // 通用打印样式
  const commonStyles = `
    @media print {
      /* 隐藏不需要打印的元素 */
      .no-print,
      nav,
      .navbar,
      .sidebar,
      header,
      .header-actions,
      .btn,
      button,
      .pagination,
      .search-bar,
      .filter-controls,
      .action-buttons,
      .floating-action,
      .modal,
      .tooltip,
      .dropdown-menu {
        display: none !important;
      }

      /* 强制显示所有主要内容元素 */
      * {
        box-sizing: border-box !important;
      }

      /* 页面基础样式 */
      body {
        font-family: 'Microsoft YaHei', 'SimSun', sans-serif !important;
        font-size: 12px !important;
        line-height: 1.4 !important;
        color: #000 !important;
        background: white !important;
        margin: 0 !important;
        padding: 15mm !important;
        width: 100% !important;
        height: auto !important;
      }

      /* 确保主要容器显示 */
      main,
      .main,
      .container,
      .content,
      div {
        display: block !important;
        visibility: visible !important;
        position: static !important;
        width: auto !important;
        height: auto !important;
        max-width: 100% !important;
        overflow: visible !important;
      }

      /* 标题样式 */
      h1, h2, h3, h4, h5, h6 {
        display: block !important;
        visibility: visible !important;
        color: #000 !important;
        page-break-after: avoid !important;
        margin-top: 1em !important;
        margin-bottom: 0.5em !important;
        font-weight: bold !important;
      }

      h1 { font-size: 18px !important; }
      h2 { font-size: 16px !important; }
      h3 { font-size: 14px !important; }
      h4 { font-size: 12px !important; }

      /* 段落和文本 */
      p, span, div, section, article {
        display: block !important;
        visibility: visible !important;
        margin: 0.3em 0 !important;
        orphans: 3 !important;
        widows: 3 !important;
      }

      span {
        display: inline !important;
      }

      /* 表格样式 */
      table {
        display: table !important;
        visibility: visible !important;
        width: 100% !important;
        border-collapse: collapse !important;
        margin-bottom: 1em !important;
      }

      tr {
        display: table-row !important;
        visibility: visible !important;
      }

      th, td {
        display: table-cell !important;
        visibility: visible !important;
        border: 1px solid #000 !important;
        padding: 4px 8px !important;
        text-align: left !important;
        font-size: 11px !important;
      }

      th {
        background: #f0f0f0 !important;
        font-weight: bold !important;
      }

      /* 图片样式 */
      img {
        display: inline-block !important;
        visibility: visible !important;
        max-width: 100% !important;
        height: auto !important;
        page-break-inside: avoid !important;
        margin: 0.2em !important;
      }

      /* 列表样式 */
      ul, ol {
        display: block !important;
        visibility: visible !important;
        margin: 0.5em 0 !important;
        padding-left: 2em !important;
      }

      li {
        display: list-item !important;
        visibility: visible !important;
        margin: 0.2em 0 !important;
      }

      /* 链接样式 */
      a {
        color: #000 !important;
        text-decoration: none !important;
      }

      /* 分页控制 */
      .page-break {
        page-break-before: always !important;
      }

      .no-page-break,
      .avoid-break {
        page-break-inside: avoid !important;
      }

      /* 强制显示重要的内容区域 */
      .survey-detail-container,
      .survey-list-container,
      .stats-container,
      .dashboard-container,
      .analytics-container {
        display: block !important;
        visibility: visible !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
    }
  `

  // 根据页面类型添加特定样式
  let specificStyles = ''

  switch (pageType) {
    case 'survey-detail':
      specificStyles = `
        @media print {
          /* 确保问卷详情容器显示 */
          .survey-detail-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 问卷信息卡片 */
          .survey-info-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 统计信息卡片 */
          .stats-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 回答项目 */
          .response-item {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ddd !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: #f9f9f9 !important;
          }

          /* 照片项目 */
          .photo-item {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ddd !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 照片网格 */
          .photo-grid {
            display: block !important;
            visibility: visible !important;
            margin: 0.5em 0 !important;
          }

          .photo-grid img {
            display: inline-block !important;
            visibility: visible !important;
            max-width: 150px !important;
            max-height: 100px !important;
            margin: 0.2em !important;
            border: 1px solid #ccc !important;
          }

          /* 确保所有问卷内容区域显示 */
          .space-y-8 > *,
          .space-y-6 > *,
          .space-y-4 > *,
          .space-y-2 > * {
            display: block !important;
            visibility: visible !important;
            margin-bottom: 1em !important;
          }

          /* 问题和回答区域 */
          .border-l-4 {
            display: block !important;
            visibility: visible !important;
            border-left: 4px solid #3b82f6 !important;
            padding-left: 0.5em !important;
            margin-bottom: 1em !important;
          }

          /* 网格布局转换为块布局 */
          .grid {
            display: block !important;
          }

          .grid > * {
            display: block !important;
            margin-bottom: 0.5em !important;
          }

          /* 弹性布局转换为块布局 */
          .flex {
            display: block !important;
          }

          .flex > * {
            display: block !important;
            margin-bottom: 0.3em !important;
          }

          /* 确保图标不显示但不影响布局 */
          .w-4, .w-5, .h-4, .h-5 {
            display: none !important;
          }

          /* 预格式化文本 */
          pre {
            display: block !important;
            visibility: visible !important;
            white-space: pre-wrap !important;
            font-family: 'Microsoft YaHei', 'SimSun', sans-serif !important;
            font-size: 11px !important;
            margin: 0.5em 0 !important;
            padding: 0.5em !important;
            background: #f5f5f5 !important;
            border: 1px solid #ddd !important;
          }
        }
      `
      break

    case 'survey-list':
      specificStyles = `
        @media print {
          /* 确保问卷列表容器显示 */
          .survey-list-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 问卷卡片 */
          .survey-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 网格布局转换为块布局 */
          .survey-grid {
            display: block !important;
            visibility: visible !important;
          }

          .survey-grid > * {
            display: block !important;
            visibility: visible !important;
            margin-bottom: 1em !important;
          }

          /* 表格样式 */
          .table-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            overflow: visible !important;
          }

          /* 确保表格行和单元格显示 */
          tbody tr {
            display: table-row !important;
            visibility: visible !important;
            page-break-inside: avoid !important;
          }

          tbody td {
            display: table-cell !important;
            visibility: visible !important;
            padding: 0.5em !important;
            border: 1px solid #ddd !important;
            font-size: 11px !important;
          }
        }
      `
      break

    case 'statistics':
      specificStyles = `
        @media print {
          /* 确保统计容器显示 */
          .stats-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 统计卡片 */
          .stat-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 图表容器 */
          .chart-container {
            display: block !important;
            visibility: visible !important;
            page-break-inside: avoid !important;
            margin-bottom: 1em !important;
            padding: 0.5em !important;
            border: 1px solid #ddd !important;
          }

          /* 统计网格 */
          .stats-grid {
            display: block !important;
            visibility: visible !important;
          }

          .stats-grid > * {
            display: block !important;
            visibility: visible !important;
            margin-bottom: 1em !important;
          }

          /* 指标卡片 */
          .metric-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            background: white !important;
          }
        }
      `
      break

    case 'dashboard':
      specificStyles = `
        @media print {
          /* 确保仪表板容器显示 */
          .dashboard-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 仪表板卡片 */
          .dashboard-card,
          .metric-card {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 仪表板网格 */
          .dashboard-grid {
            display: block !important;
            visibility: visible !important;
          }

          .dashboard-grid > * {
            display: block !important;
            visibility: visible !important;
            margin-bottom: 1em !important;
          }
        }
      `
      break

    case 'analytics':
      specificStyles = `
        @media print {
          /* 确保分析容器显示 */
          .analytics-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 分析部分 */
          .analytics-section {
            display: block !important;
            visibility: visible !important;
            border: 1px solid #ccc !important;
            margin-bottom: 1em !important;
            padding: 0.8em !important;
            page-break-inside: avoid !important;
            background: white !important;
          }

          /* 分析图表 */
          .analytics-chart {
            display: block !important;
            visibility: visible !important;
            page-break-inside: avoid !important;
            margin-bottom: 1em !important;
          }
        }
      `
      break
  }

  printStyle.textContent = commonStyles + specificStyles
}

// 移除打印样式
const removePrintStyles = (): void => {
  const printStyle = document.getElementById('page-print-styles')
  if (printStyle) {
    printStyle.remove()
  }
}

// 打印问卷报告 - 直接打印当前页面内容
export const printSurveyReport = (
  submission?: SubmittedSurvey,
  options: PrintOptions = {}
): void => {

  try {
    // 添加打印样式
    addPrintStyles('survey-detail')

    // 设置页面标题 - 使用动态生成的标题
    const originalTitle = document.title
    let printTitle = options.title

    // 如果没有指定标题，尝试从页面内容生成（基于姓名）
    if (!printTitle && submission) {
      printTitle = generateDisplayIdentifier(
        submission.surveyTitle || '问卷调查报告',
        submission.surveyId,
        submission.timestamp,
        submission.responses
      )
    }

    document.title = printTitle || '问卷调查报告'

    // 直接调用打印
    window.print()

    // 监听打印完成事件
    const cleanup = () => {
      removePrintStyles()
      document.title = originalTitle
    }

    // 监听打印完成事件
    window.addEventListener('afterprint', cleanup, { once: true })

    // 备用清理机制
    setTimeout(() => {
      if (document.getElementById('page-print-styles')) {
        cleanup()
      }
    }, 5000)

  } catch (error) {
    console.error('❌ 打印失败:', error)
    removePrintStyles()
    alert(`打印失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 批量打印多个问卷报告 - 直接打印当前页面内容
export const printMultipleSurveyReports = (
  submissions?: SubmittedSurvey[],
  options: PrintOptions = {}
): void => {
  try {
    // 添加打印样式
    addPrintStyles('survey-list')

    // 设置页面标题 - 使用动态生成的标题
    const originalTitle = document.title
    let printTitle = options.title

    // 如果没有指定标题，生成基于内容的标题
    if (!printTitle) {
      const timestamp = Date.now()
      const count = submissions?.length || 0
      // 对于列表页面，不传递responses，使用默认标题
      printTitle = generateDisplayIdentifier(
        `问卷调查列表-${count}份`,
        'survey-list',
        timestamp
      )
    }

    document.title = printTitle

    // 直接调用打印
    window.print()

    // 监听打印完成事件
    const cleanup = () => {
      removePrintStyles()
      document.title = originalTitle
    }

    // 监听打印完成事件
    window.addEventListener('afterprint', cleanup, { once: true })

    // 备用清理机制
    setTimeout(() => {
      if (document.getElementById('page-print-styles')) {
        cleanup()
      }
    }, 5000)

  } catch (error) {
    console.error('❌ 批量打印失败:', error)
    removePrintStyles()
    alert(`批量打印失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 打印统计报告 - 直接打印当前页面内容
export const printStatisticsReport = (
  submissions?: SubmittedSurvey[],
  options: PrintOptions = {}
): void => {
  try {
    // 添加打印样式
    addPrintStyles('statistics')

    // 设置页面标题 - 使用动态生成的标题
    const originalTitle = document.title
    let printTitle = options.title

    // 如果没有指定标题，生成基于内容的标题
    if (!printTitle) {
      const timestamp = Date.now()
      const count = submissions?.length || 0
      printTitle = generateDisplayIdentifier(
        `问卷统计报告-${count}份数据`,
        'statistics',
        timestamp
      )
    }

    document.title = printTitle

    // 直接调用打印
    window.print()

    // 监听打印完成事件
    const cleanup = () => {
      removePrintStyles()
      document.title = originalTitle
    }

    // 监听打印完成事件
    window.addEventListener('afterprint', cleanup, { once: true })

    // 备用清理机制
    setTimeout(() => {
      if (document.getElementById('page-print-styles')) {
        cleanup()
      }
    }, 5000)

  } catch (error) {
    console.error('❌ 统计报告打印失败:', error)
    removePrintStyles()
    alert(`统计报告打印失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 打印仪表板报告 - 直接打印当前页面内容
export const printDashboardReport = (options: PrintOptions = {}): void => {
  try {
    // 添加打印样式
    addPrintStyles('dashboard')

    // 设置页面标题 - 使用动态生成的标题
    const originalTitle = document.title
    let printTitle = options.title

    // 如果没有指定标题，生成基于内容的标题
    if (!printTitle) {
      const timestamp = Date.now()
      printTitle = generateDisplayIdentifier(
        '仪表板报告',
        'dashboard',
        timestamp
      )
    }

    document.title = printTitle

    // 直接调用打印
    window.print()

    // 监听打印完成事件
    const cleanup = () => {
      removePrintStyles()
      document.title = originalTitle
    }

    // 监听打印完成事件
    window.addEventListener('afterprint', cleanup, { once: true })

    // 备用清理机制
    setTimeout(() => {
      if (document.getElementById('page-print-styles')) {
        cleanup()
      }
    }, 5000)

  } catch (error) {
    console.error('❌ 仪表板打印失败:', error)
    removePrintStyles()
    alert(`仪表板打印失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 打印分析报告 - 直接打印当前页面内容
export const printAnalyticsReport = (options: PrintOptions = {}): void => {
  try {
    // 添加打印样式
    addPrintStyles('analytics')

    // 设置页面标题 - 使用动态生成的标题
    const originalTitle = document.title
    let printTitle = options.title

    // 如果没有指定标题，生成基于内容的标题
    if (!printTitle) {
      const timestamp = Date.now()
      printTitle = generateDisplayIdentifier(
        '分析报告',
        'analytics',
        timestamp
      )
    }

    document.title = printTitle

    // 直接调用打印
    window.print()

    // 监听打印完成事件
    const cleanup = () => {
      removePrintStyles()
      document.title = originalTitle
    }

    // 监听打印完成事件
    window.addEventListener('afterprint', cleanup, { once: true })

    // 备用清理机制
    setTimeout(() => {
      if (document.getElementById('page-print-styles')) {
        cleanup()
      }
    }, 5000)

  } catch (error) {
    console.error('❌ 分析报告打印失败:', error)
    removePrintStyles()
    alert(`分析报告打印失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

