#!/usr/bin/env bash
# 一键把本目录推到 GitHub，并提示如何开启 Pages
# 用法：./push.sh https://github.com/<你的用户名>/cet6-translation-vocab.git

set -e
REPO="$1"

if [ -z "$REPO" ]; then
  echo "用法: ./push.sh https://github.com/<你的用户名>/cet6-translation-vocab.git"
  echo "（先在 github.com 上新建一个空仓库，不要勾选 README，然后把地址填进来）"
  exit 1
fi

cd "$(dirname "$0")"

if [ ! -d .git ]; then
  git init -q
fi

# 没有全局身份时，只在本仓库设置一个占位身份
if ! git config user.email >/dev/null 2>&1; then
  git config user.email "cet6@example.com"
  git config user.name "CET6 Vocab"
  echo "· 已为本仓库设置占位 git 身份（仅本地生效）"
fi

git add -A
git commit -m "feat: CET-6 翻译高频词库（分类 + 例句 + 真题年份）" >/dev/null 2>&1 || echo "· 没有新改动需要提交"
git branch -M main

git remote remove origin >/dev/null 2>&1 || true
git remote add origin "$REPO"

echo "· 正在推送…"
git push -u origin main

USER_NAME=$(echo "$REPO" | sed -E 's#.*github\.com[/:]([^/]+)/.*#\1#')
REPO_NAME=$(echo "$REPO" | sed -E 's#.*/([^/]+?)(\.git)?$#\1#')

echo ""
echo "✅ 推送完成。"
echo ""
echo "开启 GitHub Pages："
echo "  1. 打开 https://github.com/$USER_NAME/$REPO_NAME/settings/pages"
echo "  2. Source 选 Deploy from a branch"
echo "  3. 分支选 main，目录选 / (root)，Save"
echo ""
echo "约一分钟后访问："
echo "  https://$USER_NAME.github.io/$REPO_NAME/"
