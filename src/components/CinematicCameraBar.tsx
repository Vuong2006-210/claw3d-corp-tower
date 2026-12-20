import React, { useEffect, useRef, useState } from 'react';
import { Camera, CircleDot, Eye, Film, Moon, Square, Sun, Sunset } from 'lucide-react';
import { LightingMode } from '../shared/officeData';
import { useOfficeStore } from '../store/officeStore';

const SCENIC_SHOTS: {
  id: string;
  label: string;
  point: { x: number; y: number; z: number };
  floor: 0 | 1 | 2 | 3 | 4;
  lighting?: LightingMode;
}[] = [
  { id: 'hero', label: '🏢 Toàn cảnh 4T', point: { x: 0, y: 8, z: 22 }, floor: 0 },
  { id: 'zen', label: '🐟 Hồ Zen & Cá Koi', point: { x: 42, y: 1.5, z: -55 }, floor: 0 },
  { id: 'skybridge', label: '🌉 Cầu đi bộ kính', point: { x: 62, y: 4.5, z: 22 }, floor: 0 },
  { id: 'skypool', label: '🏊 Sky Pool Mái', point: { x: 18, y: 16.5, z: -2 }, floor: 0 },
  { id: 'cafe', label: '☕ Café Đèn dây', point: { x: 28.5, y: 1.5, z: 29 }, floor: 0, lighting: 'SUNSET' },
  { id: 'plaza', label: '⛲ Quảng trường', point: { x: 0, y: 1.5, z: 30 }, floor: 0 },
];

const MAX_CLIP_SECONDS = 30;

/**
 * Keyboard shortcut `H` toggles Zen / Cinematic Mode (hides 2D HUD cleanly).
 * Includes 6 scenic camera presets, Day/Sunset/Night switcher, HD PNG Snapshot,
 * and 1-click 30 FPS 3D WebM Clip Recorder ready for TikTok @nocvuong06 / presentations.
 */
export const CinematicCameraBar: React.FC = () => {
  const cleanMode = useOfficeStore((s) => s.cleanMode);
  const lightingMode = useOfficeStore((s) => s.lightingMode);
  const toggleCleanMode = useOfficeStore((s) => s.toggleCleanMode);
  const setFocusPoint = useOfficeStore((s) => s.setFocusPoint);
  const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
  const setLightingMode = useOfficeStore((s) => s.setLightingMode);
  const triggerScreenshot = useOfficeStore((s) => s.triggerScreenshot);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);

  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    setRecording(false);
  };

  const startRecording = () => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      addNotification('crisis', '⚠️ Trình duyệt hiện tại không hỗ trợ quay trực tiếp Canvas 3D (.WebM).');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    try {
      const stream = canvas.captureStream(30);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
        a.href = url;
        a.download = `claw3d-3d-clip-${ts}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        addNotification(
          'success',
          `🎬 Đã xuất clip 3D (${(blob.size / (1024 * 1024)).toFixed(1)} MB) — tải thẳng về máy (.WebM)!`
        );
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setElapsedSec(0);
      addNotification('info', `🔴 Đang quay clip 3D mượt 30 FPS (tối đa ${MAX_CLIP_SECONDS}s)...`);

      let sec = 0;
      timerRef.current = window.setInterval(() => {
        sec += 1;
        setElapsedSec(sec);
        if (sec >= MAX_CLIP_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      addNotification('crisis', '⚠️ Không thể bắt đầu quay màn hình 3D trên trình duyệt này.');
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (useOfficeStore.getState().showBusinessOS) return;
        e.preventDefault();
        toggleCleanMode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCleanMode]);

  if (showBusinessOS) return null;

  if (!cleanMode) {
    return (
      <button
        type="button"
        onClick={toggleCleanMode}
        className="pointer-events-auto fixed bottom-4 left-4 z-20 hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/75 hover:bg-slate-900 backdrop-blur-xl border border-white/15 hover:border-cyan-400/50 text-[11px] font-bold text-slate-200 hover:text-cyan-200 shadow-lg transition"
        title="Ẩn toàn bộ HUD & mở 6 góc máy điện ảnh (phím tắt H)"
      >
        <Film className="w-3.5 h-3.5 text-cyan-400" />
        <span>Điện ảnh</span>
        <kbd className="px-1.5 py-0.2 rounded bg-white/10 font-mono text-[9.5px] text-slate-300">H</kbd>
      </button>
    );
  }

  return (
    <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[96vw] px-3 py-2 rounded-2xl bg-slate-950/85 backdrop-blur-2xl border border-cyan-400/35 shadow-[0_16px_50px_rgba(0,0,0,0.75)] flex flex-wrap items-center justify-center gap-1.5">
      {SCENIC_SHOTS.map((shot) => (
        <button
          key={shot.id}
          type="button"
          onClick={() => {
            setActiveFloor(shot.floor);
            setFocusPoint(shot.point);
            if (shot.lighting) setLightingMode(shot.lighting);
          }}
          className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-cyan-400 text-slate-100 hover:text-slate-950 border border-white/10 text-[11px] font-bold whitespace-nowrap transition"
        >
          {shot.label}
        </button>
      ))}

      <div className="h-5 w-px bg-white/15 mx-0.5 hidden sm:block" />

      <div className="flex items-center gap-1">
        {(
          [
            { id: 'DAY', icon: Sun, title: 'Ban ngày' },
            { id: 'SUNSET', icon: Sunset, title: 'Hoàng hôn' },
            { id: 'NIGHT', icon: Moon, title: 'Ban đêm' },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setLightingMode(m.id)}
              title={m.title}
              className={`p-1.5 rounded-xl border transition ${
                lightingMode === m.id
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={triggerScreenshot}
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-400 text-emerald-200 hover:text-slate-950 border border-emerald-400/40 text-[11px] font-extrabold transition"
        title="Chụp ảnh Tòa nhà 3D sắc nét (.PNG)"
      >
        <Camera className="w-3.5 h-3.5" />
        Chụp PNG
      </button>

      <button
        type="button"
        onClick={recording ? stopRecording : startRecording}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold transition ${
          recording
            ? 'bg-rose-500 text-white border-rose-300 animate-pulse shadow-lg shadow-rose-500/35'
            : 'bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white border-rose-400/40'
        }`}
        title="Quay trực tiếp thước phim 3D văn phòng (.WebM) tải về máy"
      >
        {recording ? (
          <>
            <Square className="w-3 h-3 fill-current" />
            Dừng ({String(elapsedSec).padStart(2, '0')}s)
          </>
        ) : (
          <>
            <CircleDot className="w-3.5 h-3.5" />
            Quay Clip 3D
          </>
        )}
      </button>

      <button
        type="button"
        onClick={toggleCleanMode}
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-black transition"
      >
        <Eye className="w-3.5 h-3.5" />
        Hiện HUD (H)
      </button>
    </div>
  );
};
