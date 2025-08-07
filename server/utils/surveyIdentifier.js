// 问卷标识符生成工具函数

/**
 * 从问卷回答中提取姓名的辅助函数
 * @param {Object} responses - 问卷回答数据
 * @returns {string|null} 提取的姓名或null
 */
function extractNameFromResponses(responses) {
  if (!responses || typeof responses !== 'object') {
    return null;
  }

  // 可能的姓名字段名称（按优先级排序）
  const nameFields = [
    'name',           // 英文姓名字段
    '姓名',           // 中文姓名字段
    'patient-name',   // 患者姓名
    'user-name',      // 用户姓名
    'userName',       // 驼峰命名的用户姓名
    'fullName',       // 全名
    '用户姓名',       // 中文用户姓名
    '填写人',         // 填写人
    '联系人',         // 联系人
    'contact-name',   // 联系人姓名
    'applicant-name', // 申请人姓名
    '申请人姓名'      // 中文申请人姓名
  ];

  // 遍历可能的字段名，查找姓名
  for (const field of nameFields) {
    const value = responses[field];
    if (value && typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

/**
 * 清理姓名，确保文件名安全
 * @param {string} name - 原始姓名
 * @returns {string} 清理后的姓名
 */
function sanitizeName(name) {
  return name
    .replace(/[<>:"/\\|?*]/g, '') // 移除文件名不安全的字符
    .replace(/[^\u4e00-\u9fa5\w\s]/g, '') // 保留中文、英文、数字、空格
    .replace(/\s+/g, '-') // 空格替换为连字符
    .trim()
    .substring(0, 20); // 限制姓名长度
}

/**
 * 生成基于姓名的动态标识符
 * @param {string} surveyTitle - 问卷标题
 * @param {string} surveyId - 原始问卷ID
 * @param {Date} timestamp - 时间戳
 * @param {Object} responses - 问卷回答数据
 * @returns {string} 生成的标识符
 */
function generateSurveyIdentifier(surveyTitle, surveyId, timestamp = new Date(), responses = null) {
  // 优先尝试从问卷回答中提取姓名
  let baseName = '';

  if (responses) {
    const extractedName = extractNameFromResponses(responses);
    if (extractedName) {
      baseName = sanitizeName(extractedName);
    }
  }

  // 如果没有找到姓名，回退到问卷标题
  if (!baseName) {
    // 清理标题，移除特殊字符，保留中文、英文、数字
    const cleanTitle = surveyTitle
      .replace(/[^\u4e00-\u9fa5\w\s]/g, '') // 保留中文、英文、数字、空格
      .replace(/\s+/g, '-') // 空格替换为连字符
      .trim();

    baseName = cleanTitle || '问卷调查';
  }

  // 生成时间戳后缀
  const dateStr = timestamp.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD格式

  // 如果有原始surveyId且不是默认值，可以作为后缀
  if (surveyId && surveyId !== 'sample-survey' && surveyId !== 'medical-survey-001') {
    return `${baseName}-${dateStr}`;
  }

  // 使用基础名称（姓名或标题）
  return `${baseName}-${dateStr}`;
}

/**
 * 生成文件安全的标识符（用于文件名等）
 * @param {string} surveyTitle - 问卷标题
 * @param {string} surveyId - 原始问卷ID
 * @param {Date} timestamp - 时间戳
 * @param {Object} responses - 问卷回答数据
 * @returns {string} 文件安全的标识符
 */
function generateFileSafeIdentifier(surveyTitle, surveyId, timestamp = new Date(), responses = null) {
  const identifier = generateSurveyIdentifier(surveyTitle, surveyId, timestamp, responses);

  // 进一步清理，确保文件名安全
  return identifier
    .replace(/[<>:"/\\|?*]/g, '') // 移除文件名不允许的字符
    .replace(/\s+/g, '-') // 空格替换为连字符
    .substring(0, 100); // 限制长度
}

/**
 * 生成显示用的标识符（保留更多中文字符）
 * @param {string} surveyTitle - 问卷标题
 * @param {string} surveyId - 原始问卷ID
 * @param {Date} timestamp - 时间戳
 * @param {Object} responses - 问卷回答数据
 * @returns {string} 显示用的标识符
 */
function generateDisplayIdentifier(surveyTitle, surveyId, timestamp = new Date(), responses = null) {
  // 优先尝试从问卷回答中提取姓名
  let baseName = '';

  if (responses) {
    const extractedName = extractNameFromResponses(responses);
    if (extractedName) {
      // 对于显示用标识符，保留更多字符
      baseName = extractedName
        .replace(/[<>:"/\\|?*]/g, '') // 只移除文件名不安全的字符
        .trim()
        .substring(0, 30); // 显示用可以稍长一些
    }
  }

  // 如果没有找到姓名，回退到问卷标题
  if (!baseName) {
    // 保留原始标题的更多字符，只移除明显的特殊符号
    const cleanTitle = surveyTitle
      .replace(/[<>:"/\\|?*]/g, '') // 只移除文件名不安全的字符
      .trim();

    baseName = cleanTitle || '问卷调查';
  }

  // 生成时间戳后缀
  const dateStr = timestamp.toISOString().slice(0, 10).replace(/-/g, '');

  // 如果有原始surveyId且不是默认值，可以作为后缀
  if (surveyId && surveyId !== 'sample-survey' && surveyId !== 'medical-survey-001') {
    return `${baseName}-${dateStr}`;
  }

  return `${baseName}-${dateStr}`;
}

/**
 * 根据surveyId获取问卷标题的辅助函数
 * @param {string} surveyId - 问卷ID
 * @returns {string} 问卷标题
 */
function getSurveyTitleFromId(surveyId) {
  // 问卷ID到标题的映射
  const surveyTitleMap = {
    'sample-survey': '医疗健康调查问卷',
    'medical-survey-001': '医疗健康调查问卷',
    'health-survey': '健康状况调查',
    'customer-feedback': '客户反馈调查',
    'employee-satisfaction': '员工满意度调查',
    'product-evaluation': '产品评估问卷',
    'service-quality': '服务质量调查'
  };
  
  // 如果有映射，使用映射的标题
  if (surveyTitleMap[surveyId]) {
    return surveyTitleMap[surveyId];
  }
  
  // 如果surveyId看起来像是动态生成的（包含中文或特定格式），直接使用
  if (/[\u4e00-\u9fa5]/.test(surveyId) || surveyId.includes('-')) {
    return surveyId.replace(/-\d{8}$/, ''); // 移除日期后缀
  }
  
  // 默认标题
  return '问卷调查';
}

/**
 * 生成唯一的提交ID（结合UUID和姓名/标题）
 * @param {string} surveyTitle - 问卷标题
 * @param {string} surveyId - 原始问卷ID
 * @param {string} uuid - UUID
 * @param {Object} responses - 问卷回答数据
 * @returns {string} 唯一的提交ID
 */
function generateUniqueSubmissionId(surveyTitle, surveyId, uuid, responses = null) {
  const namePrefix = generateFileSafeIdentifier(surveyTitle, surveyId, new Date(), responses);
  const shortUuid = uuid.split('-')[0]; // 使用UUID的前8位
  return `${namePrefix}-${shortUuid}`;
}

module.exports = {
  generateSurveyIdentifier,
  generateFileSafeIdentifier,
  generateDisplayIdentifier,
  getSurveyTitleFromId,
  generateUniqueSubmissionId
};
