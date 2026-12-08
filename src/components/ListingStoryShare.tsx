import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBrand } from "@/contexts/BrandContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { createListingStory, downloadStory, shareNativeStory } from "@/lib/listingStory";

const labels = {
  ar: { button: "مشاركة كصورة للستوري 📸", heading: "صورة الإعلان للستوري", hint: "بطاقة عمودية 1080 × 1920. حمّلها أو اختر تطبيقًا لمشاركتها.", loading: "جارٍ تجهيز الصورة…", download: "تحميل الصورة", share: "مشاركة الصورة", save: "حفظ أو مشاركة الصورة", error: "تعذر تجهيز الصورة. تحقق من اتصالك وحاول مجددًا.", shareError: "تعذرت المشاركة، يمكنك تحميل الصورة بدلًا من ذلك.", unsupported: "المشاركة المباشرة غير متاحة في هذا المتصفح؛ يمكنك تحميل الصورة.", retry: "حاول مجددًا" },
  en: { button: "Share as a story image 📸", heading: "Listing story image", hint: "Vertical 1080 × 1920 card. Download it or choose an app to share it.", loading: "Preparing image…", download: "Download image", share: "Share image", save: "Save or share image", error: "Could not prepare the image. Check your connection and try again.", shareError: "Could not share. You can download the image instead.", unsupported: "Direct sharing is unavailable in this browser; download the image instead.", retry: "Try again" },
  tr: { button: "Hikaye görseli olarak paylaş 📸", heading: "İlan hikaye görseli", hint: "Dikey 1080 × 1920 kart. İndirin veya paylaşmak için bir uygulama seçin.", loading: "Görsel hazırlanıyor…", download: "Görseli indir", share: "Görseli paylaş", save: "Görseli kaydet veya paylaş", error: "Görsel hazırlanamadı. Bağlantınızı kontrol edip tekrar deneyin.", shareError: "Paylaşılamadı. Bunun yerine görseli indirebilirsiniz.", unsupported: "Bu tarayıcıda doğrudan paylaşım kullanılamıyor; görseli indirebilirsiniz.", retry: "Tekrar dene" },
};

export default function ListingStoryShare({ id, title, price, images }: { id: string; title: string; price: string; images: string[] | null }) {
  const { language, t, dir } = useLanguage();
  const { logoUrl } = useBrand();
  const copy = labels[language] || labels.ar;
  const [open, setOpen] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sharing, setSharing] = useState(false);
  const native = Capacitor.isNativePlatform();
  const filename = `souqalkul-story-${id}.png`;
  const imageUrl = images?.find((url) => !/\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(url));

  useEffect(() => {
    if (!open) return;
    let active = true;
    let url = "";
    setBlob(null);
    setPreview("");
    setError(false);
    createListingStory({ title, price, imageUrl, logoUrl, appName: t.appName, rtl: dir === "rtl" })
      .then((result) => {
        if (!active) return;
        url = URL.createObjectURL(result);
        setBlob(result);
        setPreview(url);
      }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [open, title, price, imageUrl, logoUrl, t.appName, dir, retry]);

  const share = async () => {
    if (!blob) return;
    setSharing(true);
    try {
      if (native) await shareNativeStory(blob, filename, title);
      else {
        const file = new File([blob], filename, { type: "image/png" });
        if (!navigator.canShare?.({ files: [file] })) { toast.info(copy.unsupported); return; }
        await navigator.share({ files: [file], title });
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError" && !/cancel/i.test((err as Error).message || "")) toast.error(copy.shareError);
    } finally { setSharing(false); }
  };

  return <>
    <Button variant="outline" className="w-full sm:w-auto whitespace-normal h-auto min-h-10 py-2" onClick={() => setOpen(true)}>{copy.button}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent dir={dir} className="max-w-sm p-4">
        <DialogHeader className="px-5"><DialogTitle>{copy.heading}</DialogTitle><DialogDescription>{copy.hint}</DialogDescription></DialogHeader>
        {error ? <div className="space-y-3 text-center" role="alert"><p>{copy.error}</p><Button variant="outline" onClick={() => setRetry((n) => n + 1)}>{copy.retry}</Button></div>
          : preview ? <img src={preview} alt={copy.heading} className="mx-auto max-h-[52dvh] w-auto rounded-lg border object-contain" />
          : <div className="flex justify-center items-center gap-2 py-12" role="status"><Loader2 className="h-5 w-5 animate-spin" />{copy.loading}</div>}
        <div className="flex flex-wrap gap-2">
          {!native && <Button className="flex-1" disabled={!blob} onClick={() => blob && downloadStory(blob, filename)}><Download className="h-4 w-4 me-2" />{copy.download}</Button>}
          <Button className="flex-1" variant={native ? "default" : "outline"} disabled={!blob || sharing} onClick={share}>{sharing ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Share2 className="h-4 w-4 me-2" />}{native ? copy.save : copy.share}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
