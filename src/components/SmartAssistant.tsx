import { useState } from "react";

const answerFor = (value: string) => {
  const text = value.toLowerCase();
  if (text.includes("اليوم") || text.includes("خطة") || text.includes("أراجع")) return "ابدأ بجلسة تركيز 25 دقيقة: اختر محاضرة واحدة، حل الأسئلة، ثم راجع أخطاءك قبل الانتقال لمادة أخرى.";
  if (text.includes("نظري") || text.includes("مادة")) return "افتح المواد واختر المقرر، ثم ابدأ بالمحاضرات التي لم تراجعها. أقدر لاحقاً أربط الإجابة بتقدمك الحقيقي.";
  if (text.includes("اختبار") || text.includes("اختبر")) return "أنشئ اختباراً قصيراً من 10 أسئلة، فعّل المؤقت، وبعدها استخدم المراجعة لفهم الإجابات لا لحفظها فقط.";
  return "أفهم سؤالك. هذه نسخة تجريبية من مساعد MED26، وأستطيع مساعدتك في ترتيب المذاكرة، اختيار مادة، أو تجهيز اختبار.";
};

export default function SmartAssistant() {
  const [open, setOpen] = useState(false);
  const [calm, setCalm] = useState(false);
  const [messages, setMessages] = useState([{ role: "assistant", text: "أهلاً، أنا مساعدك الذكي في MED26. كيف أساعدك اليوم؟" }]);
  const [value, setValue] = useState("");
  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((current) => [...current, { role: "user", text: trimmed }, { role: "assistant", text: "جاري التفكير…" }]);
    setValue("");
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: trimmed }) });
      if (!response.ok) throw new Error("assistant unavailable");
      const payload = await response.json() as { answer?: string };
      setMessages((current) => [...current.slice(0, -1), { role: "assistant", text: payload.answer || answerFor(trimmed) }]);
    } catch {
      setMessages((current) => [...current.slice(0, -1), { role: "assistant", text: answerFor(trimmed) }]);
    }
  };
  return <>
    <div className={`smart-assistant ${open ? "is-open" : ""}`}>
      {open && <section className="smart-assistant-panel" aria-label="المساعد الذكي">
        <header className="smart-assistant-header"><div><strong>المساعد الذكي</strong><small>MED26 · نسخة تجريبية</small></div><button type="button" onClick={() => setOpen(false)} aria-label="إغلاق">×</button></header>
        <div className="smart-assistant-messages">{messages.map((message, index) => <div key={`${message.role}-${index}`} className={`smart-assistant-message ${message.role}`}>{message.text}</div>)}</div>
        <div className="smart-assistant-suggestions"><button type="button" onClick={() => send("ماذا أراجع اليوم؟")}>ماذا أراجع اليوم؟</button><button type="button" onClick={() => send("جهز لي اختبار")}>اختبرني</button></div>
        <form onSubmit={(event) => { event.preventDefault(); send(value); }} className="smart-assistant-form"><input value={value} onChange={(event) => setValue(event.target.value)} placeholder="اكتب سؤالك..." aria-label="سؤال للمساعد" /><button type="submit">إرسال</button></form>
      </section>}
      <div className="smart-assistant-actions"><button type="button" className="smart-assistant-calm" onClick={() => { setCalm(!calm); document.documentElement.classList.toggle("reduced-effects", !calm); }}>{calm ? "✦ التأثيرات" : "◌ هدوء"}</button><button type="button" className="smart-assistant-trigger" onClick={() => setOpen(!open)}>✦ المساعد الذكي</button></div>
    </div>
  </>;
}
