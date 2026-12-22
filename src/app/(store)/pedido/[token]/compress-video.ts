export const MAX_SECONDS = 15;
const LONG_SIDE = 854;
const BITS_PER_SECOND = 1_200_000; // 15 s ≈ 2,3 MB
const TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

/**
 * Regrava o vídeo no próprio celular: até 854 px, sem áudio e só os primeiros 15 s. Leva o tempo do vídeo (é em tempo
 * real). Regravar também tira a localização e os outros metadados do arquivo original. Falhou: lança erro.
 */
export async function compressVideo(file: File, onProgress: (pct: number) => void): Promise<{ blob: Blob; cut: boolean }> {
  const mimeType = typeof MediaRecorder === "undefined" ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType || !HTMLCanvasElement.prototype.captureStream) throw new Error("sem suporte");

  const src = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  // fora da página, o Safari pode não desenhar os quadros
  video.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
  document.body.append(video);
  let stream: MediaStream | null = null;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onHidden: (() => void) | undefined;
  try {
    await new Promise<void>((ok, no) => {
      timer = setTimeout(() => no(new Error("demorou")), 20_000);
      video.onloadeddata = () => ok();
      video.onerror = () => no(new Error("não abriu"));
      video.src = src;
      video.load();
    });
    clearTimeout(timer);
    const k = Math.min(1, LONG_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((video.videoWidth * k) / 2) * 2;
    canvas.height = Math.round((video.videoHeight * k) / 2) * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) throw new Error("sem imagem");
    const total = Number.isFinite(video.duration) ? Math.min(video.duration, MAX_SECONDS) : MAX_SECONDS;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITS_PER_SECOND });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    await new Promise<void>((ok, no) => {
      timer = setTimeout(() => no(new Error("demorou")), 45_000);
      onHidden = () => document.hidden && no(new Error("saiu da página"));
      document.addEventListener("visibilitychange", onHidden);
      rec.onstop = () => ok();
      rec.onerror = () => no(new Error("gravação"));
      video.onerror = () => no(new Error("leitura"));
      const draw = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        onProgress(Math.min(99, Math.round((video.currentTime / total) * 100)));
        if (video.ended || video.currentTime >= MAX_SECONDS) {
          video.pause();
          if (rec.state !== "inactive") rec.stop();
          return;
        }
        frame = requestAnimationFrame(draw);
      };
      rec.start(1000);
      video.play().then(draw, no);
    });
    const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
    if (blob.size < 5_000 || blob.size > 4 * 1024 * 1024) throw new Error("tamanho");
    return { blob, cut: Number.isFinite(video.duration) && video.duration > MAX_SECONDS + 0.5 };
  } finally {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (onHidden) document.removeEventListener("visibilitychange", onHidden);
    stream?.getTracks().forEach((t) => t.stop());
    video.remove();
    URL.revokeObjectURL(src);
  }
}
