export interface StoryInput {
  title: string;
  price: string;
  imageUrl?: string;
  logoUrl: string;
  appName: string;
  rtl: boolean;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  return image;
}

function contain(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

export async function createListingStory(input: StoryInput): Promise<Blob> {
  await document.fonts.load('700 56px Cairo');
  const [logo, product] = await Promise.all([
    loadImage(input.logoUrl),
    input.imageUrl ? loadImage(input.imageUrl) : Promise.resolve(null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const orange = "#f97316";
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.fillStyle = orange;
  ctx.fillRect(0, 0, 1080, 24);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(48, 80, 984, 1760, 48);
  ctx.fill();
  contain(ctx, logo, 440, 120, 200, 180);
  ctx.textAlign = "center";
  ctx.direction = input.rtl ? "rtl" : "ltr";
  ctx.fillStyle = "#1f2937";
  ctx.font = '700 48px Cairo, sans-serif';
  ctx.fillText(input.appName, 540, 360, 900);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(88, 420, 904, 960);
  contain(ctx, product || logo, 112, 444, 856, 912);
  ctx.fillStyle = "#1f2937";
  ctx.font = '700 56px Cairo, sans-serif';
  const words = input.title.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > 880) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  const visible = lines.slice(0, 3);
  if (lines.length > 3) visible[2] += "…";
  visible.forEach((text, index) => ctx.fillText(text, 540, 1480 + index * 78, 880));
  ctx.fillStyle = orange;
  ctx.font = '700 72px Cairo, sans-serif';
  ctx.fillText(input.price, 540, 1770, 880);
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png",
  ));
}

export function downloadStory(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function shareNativeStory(blob: Blob, filename: string, title: string) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"), import("@capacitor/share"),
  ]);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const path = `stories/${Date.now()}-${filename}`;
  const { uri } = await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true });
  try {
    await Share.share({ title, files: [uri] });
  } finally {
    setTimeout(() => { Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}); }, 300_000);
  }
}
