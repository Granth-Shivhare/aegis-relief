import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

const decode = (source, w, h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data;
};

/** Camera scan, with image-upload and paste fallbacks. Cameras need https or localhost. */
export default function Scanner({ value, onChange }) {
  const video = useRef(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!on) return;
    let stream, frame, stopped = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
      stream = s;
      if (stopped) return s.getTracks().forEach((t) => t.stop());
      video.current.srcObject = s;
      video.current.play();
      const tick = () => {
        const v = video.current;
        const text = v?.videoWidth ? decode(v, v.videoWidth, v.videoHeight) : null;
        if (text) { onChange(text); setOn(false); } else frame = requestAnimationFrame(tick);
      };
      tick();
    }).catch(() => { setError('Camera is not available. Upload a photo of the QR instead.'); setOn(false); });
    if (!navigator.mediaDevices) { setError('Camera needs https. Upload a photo of the QR instead.'); setOn(false); }
    return () => { stopped = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((t) => t.stop()); };
  }, [on]);

  const fromFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / img.width);
    const text = decode(img, Math.round(img.width * scale), Math.round(img.height * scale));
    text ? (onChange(text), setError('')) : setError('No QR code found in that image.');
  };
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => { setError(''); setOn(!on); }}>{on ? 'Stop camera' : 'Scan QR with camera'}</button>
        <label className="btn btn-quiet">Upload QR image<input type="file" accept="image/*" className="sr-only" onChange={fromFile} /></label>
      </div>
      {on && <video ref={video} playsInline muted className="w-full max-w-xs rounded-xl" />}
      <input className="input font-mono !text-sm" aria-label="QR text" placeholder="or paste the QR text" value={value} onChange={(e) => onChange(e.target.value)} />
      {error && <p className="text-sm text-critical">{error}</p>}
    </div>
  );
}
