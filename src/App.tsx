/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, DragEvent, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, Clipboard, Download, RefreshCcw, Maximize2, Settings2, Trash2, Zap, HelpCircle, X, Languages } from 'lucide-react';

type Language = 'ja' | 'en';

const i18n = {
  ja: {
    description: "スクリーンショットからデッキ部分だけを瞬時に切り出します。",
    help: "使い方を見る",
    settings: "調整設定",
    clear: "全てクリア",
    aspectRatio: "スクリーンショットのアスペクト比",
    standard: "標準 / Full HD",
    ultrawide: "ウルトラワイド",
    steamdeck: "Steam Deck / Mac",
    ipad: "iPad / 旧比率",
    fineTune: "微調整 (上級者向け)",
    customizedFrom: "から調整中",
    xOffset: "X方向オフセット",
    yOffset: "Y方向オフセット",
    width: "幅",
    height: "高さ",
    resetCrop: "切り抜き位置をリセット",
    dropZone: "スクリーンショットをここにドラッグ＆ドロップ",
    pasteInfo: "または Ctrl + V で貼り付け",
    selectFile: "ファイルを選択",
    pasted: "クリップボード",
    optimized: "16:9 最適化",
    cropResult: "切り抜き結果",
    saveImage: "画像を保存",
    originalPreview: "元の画像（プレビュー）",
    currentRatio: "現在のアスペクト比",
    targetRatio: "16:9 ターゲット",
    hint: "ヒント: マスターデュエルのスクリーンショットは通常16:9です。アスペクト比が異なる場合は他オプション指定か設定スライダー調整を試して下さい。",
    forAllDuelists: "全決闘者のために",
    howToUse: "ご利用方法",
    step1Title: "画像の読み込み",
    step1Desc: "画像をドラッグ＆ドロップ、または Ctrl + V で貼り付けます。別の画像を読み込む場合は、右上のゴミ箱アイコンでリセットしてください。",
    step2Title: "切り抜きと調整",
    step2Desc: "自動でデッキ部分が切り抜かれます。調整設定アイコンから範囲の微調整が可能です。",
    step3Title: "保存",
    step3Desc: "「画像を保存」ボタンをクリックして、加工した画像をダウンロードしてください。",
    close: "閉じる"
  },
  en: {
    description: "Instantly crop the deck section from your screenshots.",
    help: "How to use",
    settings: "Adjustment Settings",
    clear: "Clear All",
    aspectRatio: "Screenshot Aspect Ratio",
    standard: "Standard / Full HD",
    ultrawide: "Ultra-wide",
    steamdeck: "Steam Deck / Mac",
    ipad: "iPad / 4:3 Legacy",
    fineTune: "Fine-tune (Advanced)",
    customizedFrom: "customized from",
    xOffset: "X-Axis Offset",
    yOffset: "Y-Axis Offset",
    width: "Width",
    height: "Height",
    resetCrop: "Reset Crop Positions",
    dropZone: "Drag & drop your screenshot here",
    pasteInfo: "or press Ctrl + V to paste",
    selectFile: "Select File",
    pasted: "Clipboard",
    optimized: "16:9 Optimized",
    cropResult: "Cropped Result",
    saveImage: "Save Image",
    originalPreview: "Original Image (Preview)",
    currentRatio: "Current Aspect Ratio",
    targetRatio: "16:9 Target",
    hint: "Hint: Master Duel screenshots are usually 16:9. If the ratio is different, try other ratio options or adjust using the settings sliders.",
    forAllDuelists: "For All Duelists",
    howToUse: "Instructions",
    step1Title: "Import Image",
    step1Desc: "Drag and drop or press Ctrl + V to paste. To upload a different image, reset using the trash icon in the header.",
    step2Title: "Crop & Adjust",
    step2Desc: "The deck area is cropped automatically. You can fine-tune the range from the settings icon.",
    step3Title: "Save",
    step3Desc: "Click the \"Save Image\" button to download your processed crop.",
    close: "Close"
  }
};

const SHARPEN_S = 0.1;
const SHARPEN_KERNEL = [
   0,          -SHARPEN_S,            0,
  -SHARPEN_S,  1 + SHARPEN_S * 4,  -SHARPEN_S,
   0,          -SHARPEN_S,            0,
];

// Default crop proportions based on 16:9 Master Duel layout
const CROP_PRESETS = {
  '16:9':  { x: 0.255, y: 0.094, w: 0.414, h: 0.832 },
  '21:9':  { x: 0.342, y: 0.094, w: 0.315, h: 0.832 },
  '16:10': { x: 0.271, y: 0.094, w: 0.458, h: 0.832 },
  '4:3':   { x: 0.175, y: 0.094, w: 0.650, h: 0.832 },
};

export default function App() {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [croppedImage, setCroppedImage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [cropConfig, setCropConfig] = useState(CROP_PRESETS['16:9']);
  const [activePreset, setActivePreset] = useState<string>('16:9');
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [lang, setLang] = useState<Language>('ja');

  const t = i18n[lang];

  const cropConfigRef = useRef(cropConfig);
  useEffect(() => { cropConfigRef.current = cropConfig; }, [cropConfig]);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const processImage = useCallback((file: File | string) => {
    const process = (src: string) => {
      setOriginalImage(src);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        const cfg = cropConfigRef.current;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          const cropX = img.width * cfg.x;
          const cropY = img.height * cfg.y;
          const cropW = img.width * cfg.w;
          const cropH = img.height * cfg.h;

          canvas.width = cropW;
          canvas.height = cropH;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);

          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imageData.data;
          const w = canvas.width;
          const h = canvas.height;
          const output = ctx.createImageData(w, h);
          const outData = output.data;

          for (let x = 0; x < w; x++) {
            for (let ch = 0; ch < 4; ch++) {
              outData[x * 4 + ch] = data[x * 4 + ch];
              outData[((h - 1) * w + x) * 4 + ch] = data[((h - 1) * w + x) * 4 + ch];
            }
          }
          for (let y = 0; y < h; y++) {
            for (let ch = 0; ch < 4; ch++) {
              outData[y * w * 4 + ch] = data[y * w * 4 + ch];
              outData[(y * w + w - 1) * 4 + ch] = data[(y * w + w - 1) * 4 + ch];
            }
          }

          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const centerIdx = (y * w + x) * 4;
              for (let channel = 0; channel < 3; channel++) {
                let val = 0;
                for (let ky = -1; ky <= 1; ky++) {
                  for (let kx = -1; kx <= 1; kx++) {
                    const idx = ((y + ky) * w + (x + kx)) * 4 + channel;
                    val += data[idx] * SHARPEN_KERNEL[(ky + 1) * 3 + (kx + 1)];
                  }
                }
                outData[centerIdx + channel] = val < 0 ? 0 : (val > 255 ? 255 : val);
              }
              outData[centerIdx + 3] = data[centerIdx + 3];
            }
          }
          ctx.putImageData(output, 0, 0);
          setCroppedImage(canvas.toDataURL('image/png', 1.0));
        };
        img.src = src;
      }, 300);
    };

    if (typeof file === 'string') {
      process(file);
    } else {
      const reader = new FileReader();
      reader.onload = (e) => process(e.target?.result as string);
      reader.onerror = () => console.error('ファイルの読み込みに失敗しました');
      reader.readAsDataURL(file);
    }
  }, []);

  // Handle re-processing when crop config changes
  useEffect(() => {
    if (originalImage) {
      processImage(originalImage);
    }
  }, [cropConfig, originalImage, processImage]);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      processImage(file);
    }
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) processImage(file);
      }
    }
  }, [processImage]);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImage(file);
  };

  const downloadImage = () => {
    if (!croppedImage) return;
    const link = document.createElement('a');
    link.download = `deck-crop-${Date.now()}.png`;
    link.href = croppedImage;
    link.click();
  };

  const resetAll = () => {
    setOriginalImage(null);
    setCroppedImage(null);
    setCropConfig(CROP_PRESETS['16:9']);
    setActivePreset('16:9');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 p-6 font-sans selection:bg-indigo-500/30">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-indigo-600 bg-clip-text text-transparent">
              Master Duel Deck Cropper
            </h1>
            <p className="text-zinc-500 text-sm mt-1">
              {t.description}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setLang(lang === 'ja' ? 'en' : 'ja')}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-indigo-400 hover:border-indigo-500/50 transition-all flex items-center gap-2 px-3 group"
              title={lang === 'ja' ? 'Switch to English' : '日本語に切り替え'}
            >
              <Languages size={18} className="group-hover:rotate-12 transition-transform" />
              <span className="text-xs font-bold uppercase tracking-wider">{lang === 'ja' ? 'EN' : 'JP'}</span>
            </button>
            <button 
              onClick={() => setShowHelp(true)}
              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-indigo-400 transition-colors"
              title={t.help}
            >
              <HelpCircle size={20} />
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-zinc-800 text-zinc-400'}`}
              title={t.settings}
            >
              <Settings2 size={20} />
            </button>
            {originalImage && (
              <button 
                onClick={resetAll}
                className="p-2 rounded-lg hover:bg-red-500/10 text-zinc-400 hover:text-red-400 transition-colors"
                title={t.clear}
              >
                <Trash2 size={20} />
              </button>
            )}
          </div>
        </header>

        {/* Settings Panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 space-y-8">
                {/* Ratio Presets */}
                <div className="space-y-4">
                  <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                    <Maximize2 size={12} /> {t.aspectRatio}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {Object.keys(CROP_PRESETS).map((ratio) => (
                      <button
                        key={ratio}
                        onClick={() => {
                          setCropConfig(CROP_PRESETS[ratio as keyof typeof CROP_PRESETS]);
                          setActivePreset(ratio);
                        }}
                        className={`
                          px-4 py-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1
                          ${activePreset === ratio 
                            ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400' 
                            : 'bg-zinc-800/50 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'}
                        `}
                      >
                        <span className="text-lg font-bold">{ratio}</span>
                        <span className="text-[10px] opacity-70">
                          {ratio === '16:9' && t.standard}
                          {ratio === '21:9' && t.ultrawide}
                          {ratio === '16:10' && t.steamdeck}
                          {ratio === '4:3' && t.ipad}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 pt-6 border-t border-zinc-800/50">
                  <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest flex items-center justify-between">
                    <span>{t.fineTune}</span>
                    {activePreset && <span className="text-indigo-500/60 lowercase italic font-normal">{t.customizedFrom} {activePreset}</span>}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">{t.xOffset} (%)</label>
                      <input 
                        type="range" min="0" max="1" step="0.001" 
                        value={cropConfig.x} 
                        onChange={e => {
                          setCropConfig({...cropConfig, x: parseFloat(e.target.value)});
                          setActivePreset('');
                        }}
                        className="w-full accent-indigo-500" 
                      />
                      <div className="text-xs text-zinc-400 font-mono">{(cropConfig.x * 100).toFixed(1)}%</div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">{t.yOffset} (%)</label>
                      <input 
                        type="range" min="0" max="1" step="0.001" 
                        value={cropConfig.y} 
                        onChange={e => {
                          setCropConfig({...cropConfig, y: parseFloat(e.target.value)});
                          setActivePreset('');
                        }}
                        className="w-full accent-indigo-500" 
                      />
                      <div className="text-xs text-zinc-400 font-mono">{(cropConfig.y * 100).toFixed(1)}%</div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">{t.width} (%)</label>
                      <input 
                        type="range" min="0" max="1" step="0.001" 
                        value={cropConfig.w} 
                        onChange={e => {
                          setCropConfig({...cropConfig, w: parseFloat(e.target.value)});
                          setActivePreset('');
                        }}
                        className="w-full accent-indigo-500" 
                      />
                      <div className="text-xs text-zinc-400 font-mono">{(cropConfig.w * 100).toFixed(1)}%</div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">{t.height} (%)</label>
                      <input 
                        type="range" min="0" max="1" step="0.001" 
                        value={cropConfig.h} 
                        onChange={e => {
                          setCropConfig({...cropConfig, h: parseFloat(e.target.value)});
                          setActivePreset('');
                        }}
                        className="w-full accent-indigo-500" 
                      />
                      <div className="text-xs text-zinc-400 font-mono">{(cropConfig.h * 100).toFixed(1)}%</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-6 pt-6 border-t border-zinc-800">
                  <button 
                    onClick={() => {
                      setCropConfig(CROP_PRESETS['16:9']);
                      setActivePreset('16:9');
                    }}
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors group"
                  >
                    <RefreshCcw size={12} className="group-hover:rotate-180 transition-transform duration-500" /> {t.resetCrop}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Interface */}
        {!originalImage ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`
              relative h-[400px] rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center gap-6
              ${isDragOver ? 'bg-indigo-500/10 border-indigo-500' : 'bg-zinc-900/30 border-zinc-800 border-zinc-700/50'}
            `}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="p-5 bg-zinc-800 rounded-full text-indigo-400 shadow-xl shadow-indigo-500/10">
              <Upload size={48} strokeWidth={1.5} />
            </div>
            <div className="text-center space-y-2">
              <p className="text-xl font-medium">{t.dropZone}</p>
              <p className="text-zinc-500 text-sm">{t.pasteInfo}</p>
            </div>
            <label className="cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-full font-medium transition-all shadow-lg shadow-indigo-500/20 active:scale-95">
              {t.selectFile}
              <input type="file" className="hidden" accept="image/*" onChange={handleFileInput} />
            </label>
            
            <div className="absolute bottom-6 flex items-center gap-4 text-xs text-zinc-600 uppercase tracking-widest font-semibold">
              <span className="flex items-center gap-1.5"><Clipboard size={14}/> {t.pasted}</span>
              <span className="w-1 h-1 bg-zinc-800 rounded-full" />
              <span className="flex items-center gap-1.5"><Maximize2 size={14}/> {t.optimized}</span>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cropped Preview (Main Focus) */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
                  <Maximize2 size={14} className="text-indigo-400" />
                  {t.cropResult}
                </h2>
                <button 
                  onClick={downloadImage}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-all shadow-md active:scale-95"
                >
                  <Download size={16} /> {t.saveImage}
                </button>
              </div>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 shadow-2xl"
              >
                <img 
                  src={croppedImage || ''} 
                  alt={t.cropResult} 
                  className="w-full h-auto shadow-inner"
                  style={{ imageRendering: 'auto' }}
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            </div>

            {/* Original Preview (Reference) */}
            <div className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">{t.originalPreview}</h2>
              <div className="relative group bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800">
                <img 
                   src={originalImage} 
                   alt="Original" 
                   className="w-full opacity-40 group-hover:opacity-60 transition-opacity"
                   referrerPolicy="no-referrer"
                 />
                
                {/* Visual indicator of the crop range */}
                <div 
                  className="absolute border-2 border-indigo-500 bg-indigo-500/10 pointer-events-none"
                  style={{
                    left: `${cropConfig.x * 100}%`,
                    top: `${cropConfig.y * 100}%`,
                    width: `${cropConfig.w * 100}%`,
                    height: `${cropConfig.h * 100}%`,
                  }}
                />
              </div>
              
              <div className="bg-zinc-900/50 rounded-xl p-4 border border-zinc-800 text-xs space-y-3">
                <div className="flex justify-between items-center text-zinc-400">
                  <span>{t.currentRatio}</span>
                  <span className="text-zinc-200">{t.targetRatio}</span>
                </div>
                <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-lg text-indigo-300 leading-relaxed italic">
                  {t.hint}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer info */}
        <footer className="pt-12 text-center text-zinc-600 text-xs border-t border-zinc-900">
          <p>© {new Date().getFullYear()} Master Duel Deck Cropper • {t.forAllDuelists}</p>
        </footer>

        {/* Help Modal */}
        <AnimatePresence>
          {showHelp && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowHelp(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative max-w-lg w-full bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <button 
                  onClick={() => setShowHelp(false)}
                  className="absolute top-4 right-4 p-2 hover:bg-zinc-800 rounded-full text-zinc-500 transition-colors"
                >
                  <X size={20} />
                </button>

                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-lg">
                      <HelpCircle size={24} />
                    </div>
                    <h2 className="text-xl font-bold">{t.howToUse}</h2>
                  </div>

                  <div className="space-y-4">
                    <div className="flex gap-4">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold">1</div>
                      <div className="space-y-1">
                        <p className="font-semibold">{t.step1Title}</p>
                        <p className="text-sm text-zinc-400 text-pretty">
                          {t.step1Desc}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold">2</div>
                      <div className="space-y-1">
                        <p className="font-semibold">{t.step2Title}</p>
                        <p className="text-sm text-zinc-400 text-pretty">
                          {t.step2Desc}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold">3</div>
                      <div className="space-y-1">
                        <p className="font-semibold">{t.step3Title}</p>
                        <p className="text-sm text-zinc-400 text-pretty">
                          {t.step3Desc}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-zinc-800 flex justify-end">
                    <button 
                      onClick={() => setShowHelp(false)}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-xl font-medium transition-all active:scale-95"
                    >
                      {t.close}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

