import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'خطأ غير معروف' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('AppErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
      }
      if ('caches' in window) {
        caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
      }
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  private handleHome = () => {
    try {
      window.location.href = './';
    } catch {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#0b0718] text-amber-100 flex items-center justify-center p-4" dir="rtl">
          <div className="max-w-md w-full rounded-2xl border-2 border-red-500/60 bg-stone-950 p-6 text-center shadow-2xl">
            <AlertTriangle className="w-14 h-14 text-red-400 mx-auto mb-4" />
            <h1 className="text-2xl font-black text-red-300 mb-2">تعذّر تشغيل اللعبة</h1>
            <p className="text-sm text-stone-300 leading-relaxed mb-4">
              حدث خطأ أثناء تحميل الواجهة. اضغط «إعادة المحاولة» لمسح النسخة المؤقتة وتحديث اللعبة.
            </p>
            <p className="text-[10px] text-stone-500 font-mono break-all mb-5" dir="ltr">
              {this.state.message}
            </p>
            <div className="flex gap-2">
              <button
                onClick={this.handleReload}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 text-black font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                إعادة المحاولة
              </button>
              <button
                onClick={this.handleHome}
                className="flex-1 py-3 rounded-xl bg-stone-800 text-stone-200 font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                الرئيسية
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
