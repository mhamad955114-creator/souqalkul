import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Trash2, Loader2 } from "lucide-react";

type Row = { id: string; content: string; created_at: string; sender: string; receiver: string };

const AdminSentListingsTab = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data: msgs } = await supabase
      .from("messages")
      .select("id, content, created_at, sender_id, conversation_id, conversations(buyer_id, seller_id)")
      .like("content", "📢%")
      .order("created_at", { ascending: false })
      .limit(200);
    const list = (msgs ?? []) as any[];
    const ids = new Set<string>();
    list.forEach((m) => {
      ids.add(m.sender_id);
      const c = m.conversations;
      if (c) ids.add(c.buyer_id === m.sender_id ? c.seller_id : c.buyer_id);
    });
    const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", [...ids]);
    const name = (id?: string) => profs?.find((p) => p.user_id === id)?.full_name || "—";
    setRows(list.map((m) => {
      const c = m.conversations;
      const rid = c ? (c.buyer_id === m.sender_id ? c.seller_id : c.buyer_id) : undefined;
      return { id: m.id, content: m.content, created_at: m.created_at, sender: name(m.sender_id), receiver: name(rid) };
    }));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const cancel = async (id: string) => {
    if (!confirm("إلغاء هذا الإعلان المرسل؟")) return;
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("تم الإلغاء");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  if (loading) return <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!rows.length) return <p className="text-center text-muted-foreground p-8">لا توجد إعلانات مرسلة</p>;

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const link = r.content.match(/\/listing\/[\w-]+/)?.[0];
        const title = r.content.split("\n")[0].replace(/^📢\s*/, "");
        return (
          <Card key={r.id} className="p-3 flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="font-bold break-words">{link ? <a href={link} className="text-primary hover:underline">{title}</a> : title}</p>
              <p className="text-muted-foreground">المرسل: {r.sender} ← المستلم: {r.receiver}</p>
              <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("en-GB")}</p>
            </div>
            <Button size="sm" variant="destructive" onClick={() => cancel(r.id)} className="shrink-0 gap-1">
              <Trash2 className="h-4 w-4" /> إلغاء
            </Button>
          </Card>
        );
      })}
    </div>
  );
};
export default AdminSentListingsTab;
