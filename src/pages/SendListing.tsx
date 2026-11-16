import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Send, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import Header from "@/components/Header";
import BottomNavigation from "@/components/BottomNavigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type L = { id: string; title: string; images: string[] | null };
type C = { id: string; otherId: string; name: string };

const TXT = {
  ar: { title: "إرسال إعلان", pick: "1. اختر إعلانك", to: "2. اختر المستلم", send: "إرسال", none: "لا توجد إعلانات", noConv: "لا توجد محادثات بعد. ابدأ محادثة مع شخص أولًا.", ok: "تم إرسال الإعلان", fail: "تعذّر الإرسال", login: "سجّل الدخول أولًا", msg: "أرسل لك إعلانًا" },
  en: { title: "Send a listing", pick: "1. Choose your listing", to: "2. Choose recipient", send: "Send", none: "No listings", noConv: "No conversations yet. Start a chat with someone first.", ok: "Listing sent", fail: "Could not send", login: "Please sign in first", msg: "Sent you a listing" },
  tr: { title: "İlan gönder", pick: "1. İlanınızı seçin", to: "2. Alıcıyı seçin", send: "Gönder", none: "İlan yok", noConv: "Henüz sohbet yok. Önce biriyle sohbet başlatın.", ok: "İlan gönderildi", fail: "Gönderilemedi", login: "Önce giriş yapın", msg: "Size bir ilan gönderdi" },
};

const SendListing = () => {
  const { user, loading: authLoading } = useAuth();
  const { language, dir } = useLanguage();
  const s = TXT[(language as keyof typeof TXT)] ?? TXT.ar;
  const navigate = useNavigate();
  const [listings, setListings] = useState<L[]>([]);
  const [convs, setConvs] = useState<C[]>([]);
  const [listingId, setListingId] = useState<string | null>(null);
  const [convId, setConvId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      const [{ data: ls }, { data: cs }] = await Promise.all([
        supabase.from("listings").select("id,title,images").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("conversations").select("id,buyer_id,seller_id").or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`).order("updated_at", { ascending: false }),
      ]);
      setListings(ls ?? []);
      const others = (cs ?? []).map((c) => ({ id: c.id, otherId: c.buyer_id === user.id ? c.seller_id : c.buyer_id }));
      const ids = [...new Set(others.map((o) => o.otherId))];
      const { data: ps } = ids.length ? await supabase.from("profiles").select("user_id,full_name").in("user_id", ids) : { data: [] };
      const names = new Map((ps ?? []).map((p) => [p.user_id, p.full_name || "—"]));
      const seen = new Set<string>();
      setConvs(others.filter((o) => !seen.has(o.otherId) && seen.add(o.otherId)).map((o) => ({ ...o, name: names.get(o.otherId) ?? "—" })));
      setLoading(false);
    })();
  }, [user]);

  const send = async () => {
    if (!user || !listingId || !convId) return;
    const l = listings.find((x) => x.id === listingId);
    setSending(true);
    const link = `${window.location.origin}/listing/${listingId}`;
    const { error } = await supabase.from("messages").insert({
      conversation_id: convId, sender_id: user.id, content: `📢 ${s.msg}: ${l?.title ?? ""}\n${link}`,
    });
    setSending(false);
    if (error) { toast.error(`${s.fail}: ${error.message}`); return; }
    toast.success(s.ok);
    navigate("/messages");
  };

  return (
    <div className="min-h-screen bg-background pb-24 overflow-x-hidden" dir={dir}>
      <Header />
      <main className="container mx-auto px-4 py-4 max-w-2xl space-y-5">
        <h1 className="text-xl font-bold">{s.title}</h1>
        {authLoading || loading ? <Loader2 className="h-6 w-6 animate-spin mx-auto" /> : !user ? <p>{s.login}</p> : (
          <>
            <section className="space-y-2">
              <h2 className="font-bold">{s.pick}</h2>
              {listings.length === 0 && <p className="text-muted-foreground text-sm">{s.none}</p>}
              <div className="grid grid-cols-2 gap-2">
                {listings.map((l) => (
                  <button key={l.id} onClick={() => setListingId(l.id)}
                    className={`relative rounded-lg border-2 overflow-hidden text-start bg-card ${listingId === l.id ? "border-primary" : "border-border"}`}>
                    {l.images?.[0] && <img src={l.images[0]} alt="" className="w-full aspect-[4/3] object-cover" />}
                    <p className="p-2 text-sm line-clamp-2">{l.title}</p>
                    {listingId === l.id && <Check className="absolute top-1 end-1 h-5 w-5 rounded-full bg-primary text-primary-foreground p-0.5" />}
                  </button>
                ))}
              </div>
            </section>
            <section className="space-y-2">
              <h2 className="font-bold">{s.to}</h2>
              {convs.length === 0 && <p className="text-muted-foreground text-sm">{s.noConv}</p>}
              {convs.map((c) => (
                <button key={c.id} onClick={() => setConvId(c.id)}
                  className={`w-full p-3 rounded-lg border-2 text-start bg-card ${convId === c.id ? "border-primary" : "border-border"}`}>{c.name}</button>
              ))}
            </section>
            <Button className="w-full" disabled={!listingId || !convId || sending} onClick={send}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {s.send}
            </Button>
          </>
        )}
      </main>
      <BottomNavigation />
    </div>
  );
};
export default SendListing;
