# Master Duel Deck Cropper

Yu-Gi-Oh! Master Duel のデッキ画面スクリーンショットから、デッキ部分を自動で切り抜く Web ツール。

## 機能

- 画像のドラッグ&ドロップ / Ctrl+V 貼り付けに対応
- 16:9・21:9・16:10・4:3 のアスペクト比プリセット
- スライダーで切り抜き位置・サイズを微調整
- シャープニング処理で高品質出力
- リアルタイムプレビュー（元画像 / 切り抜き結果）
- 日本語 / 英語 UI 切り替え
- PNG 形式でダウンロード

## 技術スタック

- React 19 / TypeScript / Vite
- Tailwind CSS 4 / Motion (Framer Motion) / Lucide React

## セットアップ

### 前提条件

Node.js

### 手順

```bash
npm install
npm run dev   # → http://localhost:3000
```

## スクリプト一覧

| コマンド | 説明 |
|---|---|
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | 本番ビルド |
| `npm run preview` | ビルド結果プレビュー |
| `npm run lint` | 型チェック (`tsc --noEmit`) |
| `npm run clean` | `dist/` 削除 |

## 環境変数（任意）

`.env.local` を作成し以下を設定:

```
GEMINI_API_KEY=your_key
APP_URL=your_url
```
