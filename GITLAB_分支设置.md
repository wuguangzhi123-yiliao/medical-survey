# GitLab 分支设置说明

## 当前情况

✅ 代码已成功推送到 GitLab 的 `master` 分支
❌ GitLab 的默认分支是 `main`，所以网页上看不到代码

## 解决方案（选择其一）

### 方案一：将 GitLab 默认分支改为 master（推荐）

1. 访问 GitLab 项目页面：
   ```
   http://120.55.248.25:8011/root/project_yliao
   ```

2. 进入项目设置：
   - 点击左侧菜单的 **Settings** → **Repository**
   - 或者直接访问：`http://120.55.248.25:8011/root/project_yliao/-/settings/repository`

3. 修改默认分支：
   - 找到 **Default branch** 部分
   - 点击 **Expand** 展开
   - 将默认分支从 `main` 改为 `master`
   - 点击 **Save changes**

4. 刷新页面，现在应该能看到代码了！

### 方案二：取消 main 分支保护，然后推送代码到 main

1. 进入分支保护设置：
   - 访问：`http://120.55.248.25:8011/root/project_yliao/-/settings/repository`
   - 找到 **Protected branches** 部分

2. 取消 main 分支保护：
   - 找到 `main` 分支
   - 点击 **Unprotect** 或删除保护规则

3. 然后运行以下命令推送代码到 main：
   ```bash
   git push gitlab master:main --force
   ```

### 方案三：在 GitLab 网页上查看 master 分支

即使默认分支是 main，您也可以直接访问 master 分支：

1. 访问 master 分支：
   ```
   http://120.55.248.25:8011/root/project_yliao/-/tree/master
   ```

2. 或者点击分支选择器，切换到 `master` 分支查看代码

## 验证代码是否已推送

运行以下命令查看远程分支：

```bash
git ls-remote gitlab
```

您应该能看到：
- `refs/heads/master` - 包含您的代码
- `refs/heads/main` - 只有初始提交

## 推荐操作

**最简单的方法**：使用方案一，将默认分支改为 `master`，这样：
- 打开项目就能看到代码
- 后续推送也更方便
- 不需要处理分支保护问题

完成设置后，刷新 GitLab 页面即可看到所有代码！

