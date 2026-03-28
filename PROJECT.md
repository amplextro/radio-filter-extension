# Lo-Fi Radio Filter — Chrome Extension

YouTube / Twitch 等の動画サイトの音声にラジオ風のフィルタを適用する Chrome 拡張機能。
作業中の BGM として動画を流す際、声がクリアに聞こえすぎて集中を妨げる問題を解決する。

## 動機

- 作業中に動画を後ろで流していると「声」が識別できすぎて意識を持っていかれる
- ラジオの「ちょうどいい聞こえなさ」を再現したい
- 既存のオーディオビジュアライザ / フィルタ系拡張は音質劣化を「目的」としたものがない

## 技術スタック

- **Chrome Extension Manifest V3**
- **Web Audio API**
  - `BiquadFilterNode` — HPF / LPF
  - `DynamicsCompressorNode` — コンプレッサー
  - `AudioBufferSourceNode` — ノイズ生成
  - `GainNode` — ミキシング
- **chrome.tabCapture** or **chrome.offscreen** + `AudioContext` — タブ音声の取得

## アーキテクチャ概要

```
Tab Audio ──→ HPF ──→ LPF ──→ Compressor ──→ Gain ──→ Output
                                                 ↑
                              Noise Generator ──→┘
```

## スコープ

### MVP（v0.1 — Sunday Coding Day 1）

最小限の機能で「使えるもの」を目指す。

- [ ] タブの音声キャプチャ
- [ ] HPF（300Hz 付近）+ LPF（3kHz 付近）のフィルタチェーン
- [ ] ホワイトノイズ生成 & ミキシング
- [ ] DynamicsCompressorNode によるコンプレッション
- [ ] ポップアップ UI に ON/OFF トグル
- [ ] 基本パラメータ（カットオフ周波数、ノイズ量）のスライダー

### v0.2 — プリセット & フィルタバリエーション

- [ ] フィルタプリセット（AM ラジオ / 短波ラジオ / トランシーバー / 昭和テレビ etc.）
- [ ] ノイズタイプ選択（ホワイト / ピンク / ブラウン）
- [x] 音声のモノラル化（ステレオ → モノラルでラジオ感を強化）
- [x] ソフトクリッピング（WaveShaper + tanh カーブ、Drive パラメータで調整可能）
- [ ] ビットクラッシャー / さらなるサチュレーション追加
- [ ] プリセットのパラメータ詳細:
  - **AM ラジオ**: HPF 300Hz, LPF 3kHz, ホワイトノイズ軽め, コンプ強め
  - **短波ラジオ**: HPF 500Hz, LPF 2.5kHz, ノイズ多め, フェージング（LFO で音量揺らす）
  - **トランシーバー**: HPF 800Hz, LPF 2kHz, 強クリッピング, ノイズ中
  - **昭和テレビ**: HPF 200Hz, LPF 4kHz, ハムノイズ（60Hz）, 軽い歪み

### v0.3 — UI & UX 改善

- [ ] ラジオ風スキューモーフィック UI（ダイヤル、周波数表示、レトロデザイン）
- [ ] Chrome Side Panel API による常駐 UI
- [ ] 適用サイトのホワイトリスト / ブラックリスト設定
- [ ] 設定の永続化（`chrome.storage.local`）

### v0.4 — 拡張機能

- [ ] 複数タブ同時適用時のノイズ調整（タブごとの個別制御）
- [ ] 独自フィルター作成 UI（ユーザーがパラメータを組み合わせて保存）
- [ ] インポート / エクスポート（フィルタ設定の共有）

## ディレクトリ構成（想定）

```
radio-filter-extension/
├── manifest.json
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── background/
│   └── service-worker.js
├── offscreen/
│   ├── offscreen.html
│   └── offscreen.js          # AudioContext & フィルタチェーン
├── audio/
│   ├── filter-chain.js       # HPF → LPF → Compressor のセットアップ
│   ├── noise-generator.js    # ノイズ生成
│   └── presets.js            # フィルタプリセット定義
├── icons/
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md
```

## 技術メモ

### Manifest V3 での音声キャプチャ

Manifest V3 では `chrome.tabCapture` が Service Worker から直接使えない制約がある。
`chrome.offscreen` API を使って Offscreen Document を作成し、そこで `AudioContext` を構築するアプローチが推奨。

```
popup (UI) ←→ service-worker (メッセージハブ) ←→ offscreen document (AudioContext)
```

### フィルタパラメータの参考値

| パラメータ | AM ラジオ風の目安 |
|---|---|
| HPF cutoff | 300 Hz |
| LPF cutoff | 3,000 Hz |
| Noise level | -30 dB |
| Compressor threshold | -24 dB |
| Compressor ratio | 4:1 |
| Compressor attack | 0.003 s |
| Compressor release | 0.25 s |

### BiquadFilterNode の type 一覧（使用候補）

- `highpass` — HPF
- `lowpass` — LPF
- `bandpass` — バンドパス（短波ラジオ向け）
- `peaking` — 特定帯域のブースト / カット（ハムノイズ生成等）

## 参考リンク

- [Web Audio API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [BiquadFilterNode - MDN](https://developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode)
- [chrome.offscreen API](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
- [chrome.tabCapture API](https://developer.chrome.com/docs/extensions/reference/api/tabCapture)
- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
