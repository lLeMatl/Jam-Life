"use client";
import { useState, useEffect } from "react";
import { ArrowLeft, Check, Clock3, Coins, Gamepad2, Sparkles, Trophy } from "lucide-react";
import {
  cats,
  fa,
  money,
  date,
  stages,
  samples,
  type Shop,
  type Order,
  type Plan,
} from "@/lib/market";
import { Blank, Panel, useMarket, maps, call } from "./shared";
import { useNowMs } from "@/lib/clock";
import { createPracticeGame, revealPracticeCard, type MemoryGameState } from "@/lib/memory-game";
import MapView from "./Map";
import { withBase } from "@/lib/base-path";
export function Addresses() {
  const { d, run } = useMarket();
  const [value, V] = useState("");
  return (
    <details>
      <summary>مدیریت نشانی‌ها</summary>
      {d.addresses.map((a) => (
        <div className="line" key={a}>
          {a}
          <button
            className="link"
            onClick={() =>
              run("address", { addresses: d.addresses.filter((x) => x !== a) })
            }
          >
            حذف
          </button>
        </div>
      ))}
      <div className="line">
        <input
          placeholder="نشانی کامل و شماره تماس"
          value={value}
          onChange={(e) => V(e.target.value)}
        />
        <button
          className="outline"
          onClick={async () => {
            if (
              await run("address", {
                addresses: Array.from(new Set([...d.addresses, value.trim()])),
              })
            )
              V("");
          }}
        >
          افزودن
        </button>
      </div>
    </details>
  );
}
function Share({ order }: { order: Order }) {
  const [live, set] = useState(false),
    [state, status] = useState("");
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    const stop = () => {
      stopped = true;
      void call("location", { id: order.id, stop: true }).catch(() => {});
    };
    function send() {
      navigator.geolocation.getCurrentPosition(
        async (p) => {
          if (stopped) return;
          try {
            await call("location", {
              id: order.id,
              lat: p.coords.latitude,
              lng: p.coords.longitude,
            });
            status("آخرین ارسال " + date(Date.now()));
          } catch {
            status("ارسال ناموفق؛ بررسی اتصال");
          }
        },
        () => {
          set(false);
          status("مکان در دسترس نیست");
        },
        { timeout: 10000 },
      );
    }
    send();
    const timer = setInterval(send, 20000);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [live, order.id]);
  return (
    <div>
      <button
        className="outline"
        onClick={() =>
          navigator.geolocation ? set(!live) : status("مرورگر پشتیبانی نمی‌کند")
        }
      >
        {live ? "توقف اشتراک موقعیت" : "اشتراک موقعیت با خریدار"}
      </button>
      <small>{state}</small>
    </div>
  );
}
export function Orders({ mode }: { mode: string }) {
  const nowMs = useNowMs();
  const { d, run, busy } = useMarket();
  const mine = mode === "merchant",
    customer = mode === "customer",
    admin = mode === "admin";
  const list = d.orders
    .filter((o) =>
      mine
        ? o.shop === d.mine
        : customer
          ? o.customer === d.user
          : admin || o.courier === d.user,
    )
    .sort((a, b) => b.time - a.time);
  return (
    <>
      {!list.length && <Blank>هنوز سفارشی ثبت نشده است.</Blank>}
      {list.map((o) => {
        const shop = [...samples, ...d.shops].find((s) => s.id === o.shop);
        const next = (n: number, title: string) => (
          <button
            className="outline"
            disabled={busy}
            onClick={() => {
              const reference =
                n === 6
                  ? prompt(
                      "پس از تطبیق مستقل پرداخت و تحویل، شناسه یکتای رسید را وارد کنید",
                    )
                  : undefined;
              if (n === 6 && !reference) return;
              if (confirm(title + "؟"))
                run(
                  "transition",
                  { id: o.id, status: n, reference },
                  "وضعیت به‌روز شد",
                );
            }}
          >
            {title}
          </button>
        );
        return (
          <section className="panel stack" key={o.id}>
            <div className="row">
              <h3>
                {shop?.name} {o.demo && "• آزمایشی"}
              </h3>
              <b className="tag">{stages[o.status]}</b>
            </div>
            <small>
              {date(o.time)} • {o.id}
            </small>
            {o.lines.map((x) => (
              <div className="row" key={x.id}>
                {fa(x.qty)} × {x.name} {x.variant}
                <span>{money(x.price * x.qty)}</span>
              </div>
            ))}
            <small>
              ارسال {money(o.fee)} • تخفیف فروشنده {money(o.discount)}
            </small>
            <div className="row">
              <b>{money(o.total)}</b>
              {o.demo
                ? "بدون پرداخت واقعی"
                : o.status === 6
                  ? "پرداخت حضوری تأیید شد"
                  : o.status === 7
                    ? "لغو شد"
                    : "پرداخت حضوری • تأیید نشده"}
            </div>
            {shop && (
              <div className="flex">
                {!shop.demo && (
                  <a className="link" href={maps(shop)} target="_blank" rel="noopener noreferrer">
                    مسیر فروشگاه • {shop.address}
                  </a>
                )}
                {shop.phone && <a href={"tel:" + shop.phone}>{shop.phone}</a>}
              </div>
            )}
            {o.address ? (
              <a
                target="_blank" rel="noopener noreferrer"
                className="link"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent("جم " + o.address)
                }
              >
                مقصد: {o.address}
              </a>
            ) : (
              "تحویل حضوری"
            )}
            {o.note && <p>{o.note}</p>}
            {o.courier && <p>پیک: {o.courier}</p>}
            {o.location && customer && (
              <>
                <small>
                  {nowMs - o.location[2] > 60000
                    ? "موقعیت قدیمی"
                    : "آخرین موقعیت"}{" "}
                  • {date(o.location[2])}
                </small>
                <MapView center={[o.location[0], o.location[1]]} shops={[]} />
              </>
            )}
            <div className="flex">
              {(customer || mine) && !o.status && next(7, "لغو سفارش")}
              {mine && (
                <>
                  {!o.status && next(1, "پذیرش")}
                  {o.status === 1 && next(2, "آماده تحویل")}
                  {o.status === 2 &&
                    !o.address &&
                    next(5, "تحویل و دریافت وجه")}
                </>
              )}
              {mode === "courier" && (
                <>
                  {o.status === 3 && next(4, "دریافت از فروشگاه")}
                  {o.status === 4 && (
                    <>
                      <Share order={o} />
                      {next(5, "تحویل و دریافت وجه")}
                    </>
                  )}
                </>
              )}
              {admin && o.status === 5 && next(6, "تأیید نهایی پرداخت و تحویل")}
            </div>
            {customer &&
              o.status === 6 &&
              !d.reviews.some((r) => r.id === o.id) && (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run(
                      "review",
                      {
                        id: o.id,
                        text: f.get("text"),
                        stars: Number(f.get("stars")),
                      },
                      "نظر ثبت شد",
                    );
                  }}
                >
                  <select aria-label="امتیاز" name="stars">
                    {[5, 4, 3, 2, 1].map((x) => (
                      <option key={x} value={x}>
                        {fa(x)} ستاره
                      </option>
                    ))}
                  </select>
                  <textarea
                    name="text"
                    required
                    placeholder="نظر درباره خرید"
                  />
                  <button className="primary">ثبت نظر</button>
                </form>
              )}
          </section>
        );
      })}
    </>
  );
}
export function Feedback({
  shop,
  manage = false,
}: {
  shop?: Shop;
  manage?: boolean;
}) {
  const { d, run } = useMarket();
  const rows = d.reviews.filter(
    (r) => !shop || (r.shop === shop.id && !r.hidden),
  );
  return (
    <Panel title="دیدگاه‌های خریداران">
      {!rows.length && <small>هنوز دیدگاهی ثبت نشده است.</small>}
      {rows.map((r) => (
        <div className="stack panel" key={r.id}>
          <b>
            ★ {fa(r.stars)} • خرید تأییدشده {r.reported && "• گزارش شده"}
          </b>
          {r.text}
          {r.reply && <p>پاسخ فروشگاه: {r.reply}</p>}
          {!shop ? (
            <button
              className="outline"
              onClick={() => run("moderate", { id: r.id, hidden: !r.hidden })}
            >
              {r.hidden ? "بازگردانی" : "پنهان کردن"}
            </button>
          ) : manage ? (
            <button
              className="link"
              onClick={() => {
                const text = prompt("پاسخ فروشگاه");
                if (text) run("reply", { id: r.id, text });
              }}
            >
              پاسخ
            </button>
          ) : (
            d.user &&
            !r.reported && (
              <button
                className="link"
                onClick={() => run("report", { id: r.id })}
              >
                گزارش نظر
              </button>
            )
          )}
        </div>
      ))}
    </Panel>
  );
}
export function Rewards() {
  const { d, go, notice, run } = useMarket();
  const rules = d.rules;
  const [game, G] = useState<MemoryGameState>(),
    [busy, B] = useState(false);
  const play = async (index?: number) => {
    if (!rules.game) {
      if (index === undefined) G(createPracticeGame());
      else G((current) => current ? revealPracticeCard(current, index) : current);
      return;
    }
    if (!d.user) {
      go("account");
      return;
    }
    B(true);
    try {
      const next = await call("game", { index });
      G({ ...next, open: [], practice: false });
      if (next.found.length === 12) await run("read");
    } catch (e) {
      notice((e as Error).message);
    } finally {
      B(false);
    }
  };
  const pairsFound = Math.floor((game?.found.length ?? 0) / 2);
  const gameComplete = game?.found.length === 12;
  return (
    <section className="rewards-page" aria-label="بازی و جایزه">
      <header className="rewards-hero">
        <div className="rewards-hero-copy">
          <span className="rewards-eyebrow"><Sparkles size={15} aria-hidden="true" /> دنیای بازی و پاداش جم</span>
          <h2>بازی کن، سکه جمع کن</h2>
          <p>چالش روزانه‌ات را کامل کن، موجودی سکه‌هایت را ببین و فرصت‌های خریدت را دنبال کن.</p>
          <a className="rewards-more-games" href={withBase("/play")}>بازی‌های بیشتر در جم‌پلی <ArrowLeft size={16} aria-hidden="true" /></a>
        </div>
        <div className="rewards-balance-card">
          <span><Coins size={16} aria-hidden="true" /> موجودی کیف پول</span>
          <strong>{fa(d.balance)} <small>سکه</small></strong>
          <small>موجودی قابل استفاده</small>
        </div>
      </header>

      <div className="rewards-layout">
        <section className="rewards-challenge" aria-labelledby="rewards-challenge-title">
          <div className="rewards-challenge-head">
            <span className="rewards-challenge-icon"><Gamepad2 size={23} aria-hidden="true" /></span>
            <div>
              <span className="rewards-section-label">چالش روزانه</span>
              <h3 id="rewards-challenge-title">حافظه‌ات را به چالش بکش</h3>
            </div>
            <span className="rewards-daily-pill">هر روز تازه</span>
          </div>
          <p className="rewards-challenge-description">۱۲ کارت را برگردان و ۶ جفت یکسان پیدا کن. کارت‌ها را با دقت به خاطر بسپار!</p>
          <div className="rewards-game-facts">
            <div><span>تعداد کارت</span><strong>۱۲</strong></div>
            <div><span>جفت‌های لازم</span><strong>۶</strong></div>
            <div className="reward-fact"><span>پاداش تکمیل</span><strong>{rules.game ? <>{fa(rules.game)} <small>سکه</small></> : "تمرینی"}</strong></div>
          </div>
          {rules.game ? (
            <div className="rewards-prize-note"><Trophy size={16} aria-hidden="true" /> با تکمیل بازی امروز، {fa(rules.game)} سکه پاداش بگیر.</div>
          ) : (
            <div className="rewards-prize-note is-practice"><Sparkles size={16} aria-hidden="true" /> این بازی فعلاً تمرینی است و پاداش سکه برای آن فعال نیست.</div>
          )}
          {game ? (
            <>
              <div className="rewards-progress-copy">
                <span>{gameComplete ? (game.practice ? "تمرین کامل شد" : "چالش امروز کامل شد") : (game.practice ? "پیشرفت تمرین" : "پیشرفت امروز")}</span>
                <strong>{fa(pairsFound)} از ۶ جفت</strong>
              </div>
              <div className="rewards-progress" role="progressbar" aria-label="پیشرفت پیدا کردن جفت‌ها" aria-valuemin={0} aria-valuemax={6} aria-valuenow={pairsFound}>
                <span style={{ width: `${(pairsFound / 6) * 100}%` }} />
              </div>
              <div className="rewards-board" role="group" aria-label="کارت‌های بازی حافظه">
                {game.board.map((value, index) => {
                  const solved = game.found.includes(index);
                  const faceUp = value >= 0;
                  const label = cats[value] || "نماد";
                  return (
                    <button
                      key={index}
                      className={solved ? "is-solved" : faceUp ? "is-face-up" : ""}
                      aria-label={`کارت ${fa(index + 1)}${faceUp ? `، ${label}` : "، پشت کارت"}${solved ? "، جفت پیدا شده" : ""}`}
                      aria-pressed={faceUp || solved}
                      disabled={busy || solved || gameComplete}
                      onClick={() => play(index)}
                    >
                      {faceUp ? <img alt={label} src={`/cat${value}.webp`} /> : <span aria-hidden="true">؟</span>}
                    </button>
                  );
                })}
              </div>
              {gameComplete && <div className={`rewards-complete${game.practice ? " is-practice" : ""}`} role="status"><Check size={19} aria-hidden="true" /> {game.practice ? "آفرین! تمرین را کامل کردی؛ این بازی به موجودی سکه اضافه نمی‌کند." : "آفرین! چالش امروز را کامل کردی."}</div>}
              {gameComplete && game.practice && <button className="rewards-replay" onClick={() => play()}><Gamepad2 size={16} aria-hidden="true" /> یک دور دیگر</button>}
            </>
          ) : (
            <div className="rewards-game-start">
              <div className="rewards-start-art" aria-hidden="true"><Gamepad2 size={34} /></div>
              <div><strong>آماده‌ای؟</strong><span>برای شروع، کارت‌ها را به خاطر بسپار و جفت‌ها را پیدا کن.</span></div>
              <button className="primary" disabled={busy} onClick={() => rules.game ? (d.user ? play() : go("account")) : play()}>
                {rules.game ? (d.user ? "شروع چالش" : "ورود برای دریافت پاداش") : "شروع تمرین"} <ArrowLeft size={17} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        <aside className="rewards-wallet" aria-labelledby="rewards-wallet-title">
          <div className="rewards-wallet-head">
            <span className="rewards-wallet-icon"><Coins size={21} aria-hidden="true" /></span>
            <div><span className="rewards-section-label">پاداش‌های تو</span><h3 id="rewards-wallet-title">کیف پول سکه</h3></div>
          </div>
          <div className="rewards-wallet-total"><strong>{fa(d.balance)}</strong><span>سکه</span></div>
          <div className="rewards-conversion">
            <span>ارزش احتمالی سکه‌های تو</span>
            <strong>{fa(d.balance)} سکه <span>≈</span> {money(rules.unit ? Math.round((d.balance / rules.unit) * rules.value) : 0)}</strong>
          </div>
          <div className="rewards-howto">
            <span className="rewards-section-label">چطور فرصت خرید بگیری؟</span>
            <p>سفارش کامل و تأییدشدهٔ بدون تخفیف از {money(rules.minimum)} در فروشگاه عضو، فرصت خرید بعدی تا {fa(rules.percent)}٪ را در همان فروشگاه فعال می‌کند.</p>
          </div>
          {d.unlocks.length > 0 && (
            <div className="rewards-unlocks">
              <strong><Check size={15} aria-hidden="true" /> فرصت‌های فعال</strong>
              {d.unlocks.map((id) => (
                <span key={id}>{d.shops.find((shop) => shop.id === id)?.name || "فروشگاه عضو"}</span>
              ))}
            </div>
          )}
          <details className="rewards-ledger">
            <summary><span><Clock3 size={16} aria-hidden="true" /> گردش سکه</span><small>{fa(d.ledger.length)} تراکنش</small></summary>
            {!d.ledger.length ? (
              <p className="rewards-ledger-empty">هنوز تراکنشی ثبت نشده؛ با خرید از فروشگاه‌های عضو، گردش سکه‌هایت اینجا نمایش داده می‌شود.</p>
            ) : (
              <div className="rewards-ledger-list">
                {d.ledger.map((entry) => (
                  <div className="rewards-ledger-row" key={entry.id}>
                    <span className="rewards-ledger-dot"><Coins size={15} aria-hidden="true" /></span>
                    <span className="rewards-ledger-copy"><strong>{entry.message}</strong><small>{date(entry.time)}</small></span>
                    <b className={entry.coins < 0 ? "is-negative" : ""}>{entry.coins > 0 ? "+" : ""}{fa(entry.coins)}</b>
                  </div>
                ))}
              </div>
            )}
          </details>
        </aside>
      </div>
    </section>
  );
}
export function Operations() {
  const { d, run } = useMarket();
  const [rules, R] = useState(d.rules),
    [plans, P] = useState<Plan[]>(d.plans),
    [skip, H] = useState<string[]>([]);
  if (d.role === "courier")
    return (
      <>
        <Panel title="مأموریت‌های آماده">
          {!d.tasks.length && "مأموریت آماده نیست"}
          {d.tasks
            .filter((t) => !skip.includes(t.id))
            .map((t) => {
              const s = d.shops.find((x) => x.id === t.shop);
              return (
                <div className="line" key={t.id}>
                  {s?.name} • {s?.address}
                  <button
                    className="primary"
                    onClick={() => run("transition", { id: t.id, status: 3 })}
                  >
                    پذیرش
                  </button>
                  <button onClick={() => H([...skip, t.id])}>
                    رد در این نوبت
                  </button>
                </div>
              );
            })}
        </Panel>
        <Orders mode="courier" />
      </>
    );
  if (d.role === "moderator") return <Feedback />;
  if (d.role !== "admin") return null;
  return (
    <>
      <Panel title="مدیریت بازار">
        <details>
          <summary>اعضا و مجوزها</summary>
          {d.members.map((u) => (
            <div className="line" key={u.id}>
              {u.id} • {u.role}
              {u.role !== "admin" && (
                <select
                  aria-label="نقش"
                  value={u.role}
                  onChange={(e) => {
                    if (confirm("تغییر مجوز؟"))
                      run("role", { id: u.id, role: e.target.value });
                  }}
                >
                  <option value="customer">مشتری</option>
                  <option value="moderator">ناظر</option>
                  <option value="courier">پیک</option>
                </select>
              )}
            </div>
          ))}
        </details>
        <details>
          <summary>فروشگاه‌ها و فعال‌سازی اشتراک</summary>
          {d.shops.map((s) => (
            <div className="panel stack" key={s.id}>
              {s.name} • {s.address} • {s.phone}
              <button
                className="outline"
                onClick={() => {
                  if (confirm("تغییر وضعیت؟"))
                    run("activate", { id: s.id, active: !s.active });
                }}
              >
                {s.active ? "تعلیق" : "تأیید فروشگاه"}
              </button>
              {d.plans.map((p, i) => (
                <button
                  className="link"
                  key={i}
                  onClick={() => {
                    const reference = prompt(
                      "پس از بررسی پرداخت، شناسه رسید یکتا (حداقل شش حرف)",
                    );
                    if (reference)
                      run("subscribe", { id: s.id, plan: i, reference });
                  }}
                >
                  فعال‌سازی / تمدید {p.name} • {money(p.price)}
                </button>
              ))}
            </div>
          ))}
        </details>
        <details>
          <summary>تنظیمات مالی و طرح‌ها</summary>
          <div className="fields">
            {(Object.keys(rules) as (keyof typeof rules)[]).map((k) => (
              <label key={k}>
                {
                  {
                    minimum: "حداقل خرید",
                    percent: "حداکثر درصد",
                    unit: "تعداد سکه",
                    value: "ارزش تومان",
                    game: "سکه بازی روزانه",
                  }[k]
                }
                <input
                  type="number"
                  value={rules[k]}
                  onChange={(e) => R({ ...rules, [k]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          {plans.map((p, i) => (
            <div key={i} className="fields panel">
              {(Object.keys(p) as (keyof Plan)[]).map((k) => (
                <label key={k}>
                  {
                    {
                      name: "نام",
                      days: "روز",
                      templates: "تعداد قالب از ۱ تا ۳",
                      price: "تومان",
                      limit: "سقف کالا",
                    }[k]
                  }
                  <input
                    value={p[k]}
                    onChange={(e) =>
                      P(
                        plans.map((t, j) =>
                          j === i
                            ? {
                                ...p,
                                [k]:
                                  k === "name"
                                    ? e.target.value
                                    : +e.target.value,
                              }
                            : t,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <button onClick={() => P(plans.filter((_, j) => i !== j))}>
                حذف طرح از فروش
              </button>
            </div>
          ))}
          <div className="flex">
            <button
              className="outline"
              onClick={() =>
                P([
                  ...plans,
                  { name: "", days: 0, templates: 1, limit: 0, price: 0 },
                ])
              }
            >
              طرح تازه
            </button>
            <button
              className="primary"
              onClick={() => {
                if (confirm("قوانین جدید اعمال شود؟"))
                  run("settings", { plans, rules }, "ذخیره شد");
              }}
            >
              ذخیره قوانین و طرح‌ها
            </button>
          </div>
        </details>
        <details>
          <summary>گزارش عملیات اخیر</summary>
          {d.audit.map((e) => (
            <div key={e.id} className="line">
              {date(e.time)} • {e.actor} ← {e.user} • {e.message} •{" "}
              {fa(e.coins)}
            </div>
          ))}
        </details>
      </Panel>
      <Feedback />
      <h2>سفارش‌ها و بررسی پرداخت</h2>
      <Orders mode="admin" />
    </>
  );
}
