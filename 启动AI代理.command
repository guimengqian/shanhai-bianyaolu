#!/bin/zsh
# 双击运行：启动本机 AI 代理，然后打开游戏。
# API Key 只保存在这个终端窗口的内存里，不会写入任何文件。
cd "$(dirname "$0")"
echo "《白泽图》AI 代理"
echo "------------------------------------------"
if [[ -z "$ANTHROPIC_API_KEY" && -z "$ANTHROPIC_AUTH_TOKEN" ]]; then
  echo -n "请粘贴 Anthropic API Key（输入不显示，回车确认）："
  read -s KEY
  echo
  export ANTHROPIC_API_KEY="$KEY"
fi
open "index.html"
echo "游戏已打开。在游戏的『设置』里勾选『接入 AI』，API 地址填 http://127.0.0.1:8787，Key 留空，点保存。"
echo "关闭这个窗口，AI 代理就会停止。"
echo "------------------------------------------"
node tools/ai-proxy.mjs
