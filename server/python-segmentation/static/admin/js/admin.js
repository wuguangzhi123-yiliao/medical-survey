/**
 * 管理后台 JavaScript
 * 提供交互功能和用户体验增强
 */

// 全局配置
const AdminApp = {
  init() {
    this.setupFlashMessages();
    this.setupConfirmDialogs();
    this.setupImagePreviews();
    this.setupTableSorting();
    this.setupSearchFilters();
    this.setupFormValidation();
    console.log('✅ 管理后台已初始化');
  },

  /**
   * 自动隐藏闪现消息
   */
  setupFlashMessages() {
    const flashMessages = document.querySelectorAll('.flash-message');
    flashMessages.forEach(message => {
      // 5秒后自动淡出
      setTimeout(() => {
        message.style.transition = 'opacity 0.5s, transform 0.5s';
        message.style.opacity = '0';
        message.style.transform = 'translateY(-20px)';
        setTimeout(() => message.remove(), 500);
      }, 5000);

      // 点击关闭
      message.style.cursor = 'pointer';
      message.addEventListener('click', () => {
        message.style.transition = 'opacity 0.3s, transform 0.3s';
        message.style.opacity = '0';
        message.style.transform = 'translateY(-20px)';
        setTimeout(() => message.remove(), 300);
      });
    });
  },

  /**
   * 确认对话框
   */
  setupConfirmDialogs() {
    document.querySelectorAll('[data-confirm]').forEach(element => {
      element.addEventListener('click', (e) => {
        const message = element.getAttribute('data-confirm');
        if (!confirm(message)) {
          e.preventDefault();
          return false;
        }
      });
    });
  },

  /**
   * 图片预览功能
   */
  setupImagePreviews() {
    const images = document.querySelectorAll('.photo-item img, .thumbnail');
    images.forEach(img => {
      img.style.cursor = 'pointer';
      img.addEventListener('click', () => {
        this.showImageModal(img.src, img.alt || '图片预览');
      });
    });
  },

  /**
   * 显示图片模态框
   */
  showImageModal(src, title) {
    // 创建模态框
    const modal = document.createElement('div');
    modal.className = 'image-modal';
    modal.innerHTML = `
      <div class="modal-overlay"></div>
      <div class="modal-content">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <img src="${src}" alt="${title}">
        </div>
      </div>
    `;

    // 添加样式
    if (!document.getElementById('modal-styles')) {
      const style = document.createElement('style');
      style.id = 'modal-styles';
      style.textContent = `
        .image-modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          animation: fadeIn 0.3s;
        }
        
        .modal-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(4px);
        }
        
        .modal-content {
          position: relative;
          background: white;
          border-radius: 12px;
          max-width: 90vw;
          max-height: 90vh;
          overflow: hidden;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
          animation: slideUp 0.3s;
        }
        
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem 1.5rem;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .modal-header h3 {
          margin: 0;
          font-size: 1.25rem;
          color: #1f2937;
        }
        
        .modal-close {
          background: none;
          border: none;
          font-size: 2rem;
          color: #6b7280;
          cursor: pointer;
          line-height: 1;
          padding: 0;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          transition: all 0.2s;
        }
        
        .modal-close:hover {
          background-color: #f3f4f6;
          color: #1f2937;
        }
        
        .modal-body {
          padding: 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          max-height: calc(90vh - 80px);
        }
        
        .modal-body img {
          max-width: 100%;
          max-height: calc(90vh - 100px);
          object-fit: contain;
          border-radius: 8px;
        }
        
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        
        @keyframes slideUp {
          from {
            transform: translateY(50px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    // 关闭功能
    const closeModal = () => {
      modal.style.animation = 'fadeIn 0.3s reverse';
      setTimeout(() => modal.remove(), 300);
    };

    modal.querySelector('.modal-close').addEventListener('click', closeModal);
    modal.querySelector('.modal-overlay').addEventListener('click', closeModal);

    // ESC键关闭
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        closeModal();
        document.removeEventListener('keydown', handleEsc);
      }
    };
    document.addEventListener('keydown', handleEsc);
  },

  /**
   * 表格排序功能
   */
  setupTableSorting() {
    const tables = document.querySelectorAll('.table');
    tables.forEach(table => {
      const headers = table.querySelectorAll('th[data-sortable]');
      headers.forEach((header, index) => {
        header.style.cursor = 'pointer';
        header.style.userSelect = 'none';
        
        // 添加排序图标
        const icon = document.createElement('span');
        icon.className = 'sort-icon';
        icon.innerHTML = ' ↕';
        header.appendChild(icon);

        header.addEventListener('click', () => {
          this.sortTable(table, index);
        });
      });
    });
  },

  /**
   * 表格排序实现
   */
  sortTable(table, columnIndex) {
    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const isAscending = table.dataset.sortOrder !== 'asc';

    rows.sort((a, b) => {
      const aValue = a.cells[columnIndex].textContent.trim();
      const bValue = b.cells[columnIndex].textContent.trim();

      // 尝试作为数字比较
      const aNum = parseFloat(aValue);
      const bNum = parseFloat(bValue);

      if (!isNaN(aNum) && !isNaN(bNum)) {
        return isAscending ? aNum - bNum : bNum - aNum;
      }

      // 字符串比较
      return isAscending 
        ? aValue.localeCompare(bValue, 'zh-CN')
        : bValue.localeCompare(aValue, 'zh-CN');
    });

    // 更新表格
    rows.forEach(row => tbody.appendChild(row));
    table.dataset.sortOrder = isAscending ? 'asc' : 'desc';

    // 更新排序图标
    const headers = table.querySelectorAll('th[data-sortable]');
    headers.forEach((header, index) => {
      const icon = header.querySelector('.sort-icon');
      if (index === columnIndex) {
        icon.innerHTML = isAscending ? ' ↑' : ' ↓';
      } else {
        icon.innerHTML = ' ↕';
      }
    });
  },

  /**
   * 搜索和筛选功能
   */
  setupSearchFilters() {
    const searchInputs = document.querySelectorAll('.search-input');
    searchInputs.forEach(input => {
      input.addEventListener('input', (e) => {
        this.filterTable(e.target.value, e.target.dataset.target);
      });
    });
  },

  /**
   * 表格过滤实现
   */
  filterTable(query, targetSelector) {
    const table = document.querySelector(targetSelector);
    if (!table) return;

    const rows = table.querySelectorAll('tbody tr');
    const lowerQuery = query.toLowerCase();

    rows.forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(lowerQuery) ? '' : 'none';
    });
  },

  /**
   * 表单验证
   */
  setupFormValidation() {
    const forms = document.querySelectorAll('form[data-validate]');
    forms.forEach(form => {
      form.addEventListener('submit', (e) => {
        if (!this.validateForm(form)) {
          e.preventDefault();
          return false;
        }
      });
    });
  },

  /**
   * 表单验证实现
   */
  validateForm(form) {
    let isValid = true;
    const inputs = form.querySelectorAll('input[required], textarea[required], select[required]');

    inputs.forEach(input => {
      if (!input.value.trim()) {
        this.showFieldError(input, '此字段为必填项');
        isValid = false;
      } else {
        this.clearFieldError(input);
      }
    });

    return isValid;
  },

  /**
   * 显示字段错误
   */
  showFieldError(input, message) {
    this.clearFieldError(input);
    
    input.style.borderColor = '#ef4444';
    const error = document.createElement('div');
    error.className = 'field-error';
    error.style.color = '#ef4444';
    error.style.fontSize = '0.875rem';
    error.style.marginTop = '0.25rem';
    error.textContent = message;
    
    input.parentNode.appendChild(error);
  },

  /**
   * 清除字段错误
   */
  clearFieldError(input) {
    input.style.borderColor = '';
    const error = input.parentNode.querySelector('.field-error');
    if (error) {
      error.remove();
    }
  },

  /**
   * 复制到剪贴板
   */
  copyToClipboard(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast('已复制到剪贴板', 'success');
      });
    } else {
      // 降级方案
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.showToast('已复制到剪贴板', 'success');
    }
  },

  /**
   * 显示提示消息
   */
  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `flash-message ${type}`;
    toast.textContent = message;
    toast.style.position = 'fixed';
    toast.style.top = '20px';
    toast.style.right = '20px';
    toast.style.zIndex = '10000';
    toast.style.minWidth = '250px';
    
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.5s, transform 0.5s';
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(400px)';
      setTimeout(() => toast.remove(), 500);
    }, 3000);
  }
};

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => AdminApp.init());
} else {
  AdminApp.init();
}

// 导出到全局作用域
window.AdminApp = AdminApp;

