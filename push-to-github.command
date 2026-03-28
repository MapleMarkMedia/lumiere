#!/bin/bash
# Push Lumiere theme to GitHub
# Double-click this file to run it in Terminal

# Get the directory this script is in
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

echo "🚀 Pushing Lumiere theme to GitHub..."
echo ""

git push -u origin main

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ Done! Lumiere is live at https://github.com/MapleSolutions/lumiere"
else
  echo ""
  echo "❌ Push failed. You may need to authenticate with GitHub first."
  echo "   Run: git push -u origin main"
fi

echo ""
echo "Press any key to close..."
read -n 1
