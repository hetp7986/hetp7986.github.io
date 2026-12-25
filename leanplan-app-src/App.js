import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// LeanPlan — Lean Model Canvas business planner
// Premium dark navy + gold, matching the approved BizGuides-style preview.
// All plans are stored on the phone (AsyncStorage). No login, no server.

const C = {
  bg: '#0a1424',
  bg2: '#081120',
  card: '#0e1b31',
  card2: '#12213c',
  border: '#263b63',
  gold: '#c9a24b',
  goldLight: '#e8c877',
  ivory: '#f3ecd9',
  muted: '#9fb0c8',
  faint: '#7e90ad',
  darkText: '#14100a',
};
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const STORAGE_KEY = 'leanplan.plans.v1';

// The 9 Lean Canvas blocks, in the recommended order to fill them.
const BLOCKS = [
  {
    key: 'customer', title: 'Customer Segments', short: 'Customer',
    q: 'Who exactly has this problem?',
    formula: 'First customers: [specific group] in [place] who [behaviour].',
    example: 'Salons & cleaning companies active on Instagram, with no website.',
    tip: 'Be narrow. "Everyone" is not a customer. Name the very first 10 people you will sell to.',
    placeholder: 'e.g. Salon owners in Pune who take bookings on Instagram DM…',
  },
  {
    key: 'problem', title: 'Problem', short: 'Problem',
    q: 'What are their top 1–3 problems?',
    formula: 'They struggle with [pain]. Today they solve it by [existing alternative].',
    example: 'Owners answer price/menu questions all day in DMs. Today: WhatsApp replies, one by one.',
    tip: 'Write the problem in the customer\u2019s words. If they do nothing about it today, the pain may be too small.',
    placeholder: 'Top problems + what they do today instead…',
  },
  {
    key: 'uvp', title: 'Unique Value Proposition', short: 'Promise',
    q: 'Why should they choose you?',
    formula: 'We help [customer] get [result] without [pain].',
    example: 'We help local businesses get a premium website without paying first — see your free demo, pay only if you love it.',
    tip: 'One clear sentence. If a stranger cannot repeat your promise in 5 seconds, make it shorter.',
    placeholder: 'We help … get … without …',
  },
  {
    key: 'solution', title: 'Solution', short: 'Solution',
    q: 'What is the smallest thing you can offer?',
    formula: 'For each problem, one simple feature or service step.',
    example: 'A ready demo website with services, prices and one-tap WhatsApp booking.',
    tip: 'Keep it sketchy. This is the minimum that solves the problem, not a full feature list.',
    placeholder: 'The simplest offer that solves each problem…',
  },
  {
    key: 'channels', title: 'Channels', short: 'Channels',
    q: 'How will you reach your first customers?',
    formula: 'First channel: [where they already are]. Then: [second channel].',
    example: 'Personalised Instagram DM with their own demo link, then one follow-up after 3 days.',
    tip: 'Go where your customer already spends time. One channel that works beats five that don\u2019t.',
    placeholder: 'Instagram DM, WhatsApp, calls, referrals, ads…',
  },
  {
    key: 'revenue', title: 'Revenue Streams', short: 'Money',
    q: 'How will you make money, and at what price?',
    formula: '[Price] per [customer/order/month]. First sale target: [number].',
    example: '₹5,000 starter website, ₹8,000 business website. Care plan later.',
    tip: 'Write real numbers, not "subscriptions". Price is a guess until someone pays.',
    placeholder: 'Price, payment type, first revenue target…',
  },
  {
    key: 'costs', title: 'Cost Structure', short: 'Costs',
    q: 'What will it cost to build, sell and run?',
    formula: 'Fixed: [monthly costs]. Per customer: [variable cost].',
    example: 'Domain/hosting, outreach time, 30% caller commission per closed deal.',
    tip: 'Include your time. A business that only works with free labour is a hobby.',
    placeholder: 'Tools, rent, delivery, commission, your time…',
  },
  {
    key: 'metrics', title: 'Key Metrics', short: 'Metrics',
    q: 'Which numbers prove it is working?',
    formula: '[Action] → [response] → [sale]. Target: [number] per week.',
    example: 'Demos sent → replies → calls → paid. Target: 2 replies per 10 demos.',
    tip: 'Pick 3–5 numbers you will check every week. If a number never changes a decision, drop it.',
    placeholder: 'The 3–5 numbers you will check weekly…',
  },
  {
    key: 'advantage', title: 'Unfair Advantage', short: 'Advantage',
    q: 'What cannot easily be copied or bought?',
    formula: 'We have [asset/skill/access] that competitors don\u2019t.',
    example: 'Demo-first system + a growing niche design library + local relationships.',
    tip: 'It is okay to leave this blank at first. It grows with proof, customers and reputation.',
    placeholder: 'Skill, community, data, partnership, brand…',
  },
];

const TEMPLATES = [
  {
    id: 'local', name: 'Local service', sub: 'Salon, clinic, cleaning, repair',
    planName: 'My Local Service',
    fill: {
      customer: '[Service] customers in [city/area] who book on WhatsApp/Instagram.',
      problem: 'Customers ask price & timing again and again. Today: phone calls and DMs.',
      uvp: 'We help [customers] book [service] in one tap without calling again and again.',
      channels: 'Instagram, Google Maps, WhatsApp broadcast, referrals.',
      revenue: '₹[price] per service / package.',
      metrics: 'Enquiries → bookings → repeat customers, checked weekly.',
    },
  },
  {
    id: 'store', name: 'Online store', sub: 'Products, delivery, repeat orders',
    planName: 'My Online Store',
    fill: {
      customer: 'Buyers of [product] in [city/India] who order on Instagram/WhatsApp.',
      problem: 'No catalogue with prices; every order needs 10 messages. Today: screenshots in DM.',
      uvp: 'We help [buyers] order [product] in 2 minutes without DM confusion.',
      channels: 'Instagram reels, WhatsApp catalogue, marketplaces.',
      revenue: '₹[price] per order, average order value ₹[amount].',
      metrics: 'Visitors → orders → repeat orders, checked weekly.',
    },
  },
  {
    id: 'saas', name: 'App / SaaS', sub: 'Users, subscription, retention',
    planName: 'My App Idea',
    fill: {
      customer: '[Role] at [type/size of company] who do [task] every week.',
      problem: '[Task] takes [hours] manually. Today: Excel / WhatsApp / paper.',
      uvp: 'We help [role] finish [task] in [minutes] without [pain].',
      channels: 'Communities, cold outreach, content, partnerships.',
      revenue: '₹[price]/month per user or business.',
      metrics: 'Signups → active users → paid → retained, checked weekly.',
    },
  },
  {
    id: 'restaurant', name: 'Restaurant / café', sub: 'Footfall, menu, delivery apps',
    planName: 'My Restaurant',
    fill: {
      customer: 'People near [area] who eat out / order [cuisine] [how often].',
      problem: 'Menu & prices not easy to see; peak-hour waiting. Today: calls and walk-ins.',
      uvp: 'We help [customers] see the menu and order/book in one tap without waiting on calls.',
      channels: 'Google Maps, Instagram, delivery apps, local flyers.',
      revenue: 'Average bill ₹[amount], [covers] per day.',
      metrics: 'Footfall/orders → average bill → repeat visits, checked weekly.',
    },
  },
];

function emptyBlocks(fill) {
  const blocks = {};
  BLOCKS.forEach((b) => {
    blocks[b.key] = { text: (fill && fill[b.key]) || '', kind: '' };
  });
  return blocks;
}

function makePlan(name, tagline, fill, version) {
  const now = Date.now();
  return {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    name: name || 'New business plan',
    tagline: tagline || '',
    version: version || 1,
    createdAt: now,
    updatedAt: now,
    blocks: emptyBlocks(fill),
    riskiest: '',
    nextTest: '',
  };
}

function seedPlans() {
  const biz = makePlan('BizGuides', 'Websites for local businesses', null, 3);
  const bizText = {
    customer: 'Instagram-active local businesses (salons, cleaning companies) with no website.',
    problem: 'Repeated DM questions on price/services; no trust link to share. Today: manual WhatsApp/DM replies.',
    uvp: 'We help local businesses get a premium website without paying first — see your free demo, pay only if you love it.',
    solution: 'Premium demo website first, with services, prices and one-tap WhatsApp booking.',
    channels: 'Instagram DM, WhatsApp, cold email, cold calls.',
    revenue: '₹5,000 starter website · ₹8,000 business website.',
    costs: 'Time, domain/hosting, tools, 30% caller commission.',
  };
  Object.keys(bizText).forEach((k) => { biz.blocks[k] = { text: bizText[k], kind: 'guess' }; });
  biz.blocks.customer.kind = 'fact';
  biz.blocks.problem.kind = 'fact';
  biz.riskiest = 'uvp';
  biz.nextTest = 'Send 10 personalised demos this week and measure replies.';

  const wedding = makePlan('Wedding Video', '$100 invitation video for USA 2027 couples', null, 1);
  const wedText = {
    customer: 'USA couples marrying in 2027, active on Instagram.',
    problem: 'Paper invitations are costly and slow to share with far-away guests.',
    uvp: 'A premium 1-minute invitation video couples can share on WhatsApp/Instagram in one tap.',
    solution: 'Ready sample styles; personalise photos, names, date and venue.',
    channels: 'Instagram DM, Facebook bride groups, Threads.',
  };
  Object.keys(wedText).forEach((k) => { wedding.blocks[k] = { text: wedText[k], kind: 'guess' }; });
  return [biz, wedding];
}

function doneCount(plan) {
  return BLOCKS.filter((b) => plan.blocks[b.key] && plan.blocks[b.key].text.trim()).length;
}
function guessBlocks(plan) {
  return BLOCKS.filter(
    (b) => plan.blocks[b.key] && plan.blocks[b.key].text.trim() && plan.blocks[b.key].kind === 'guess'
  );
}
function summaryText(plan) {
  const lines = [`${plan.name} — Lean Canvas (v${plan.version})`];
  if (plan.tagline) lines.push(plan.tagline);
  lines.push('');
  BLOCKS.forEach((b, i) => {
    const v = plan.blocks[b.key];
    lines.push(`${i + 1}. ${b.title}: ${v && v.text.trim() ? v.text.trim() : '—'}`);
  });
  if (plan.nextTest) lines.push('', `Next test: ${plan.nextTest}`);
  lines.push('', 'Made with LeanPlan');
  return lines.join('\n');
}
function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function pdfHtml(plan) {
  const rows = BLOCKS.map((b, i) => {
    const v = plan.blocks[b.key];
    const kind = v && v.kind ? ` <span style="color:#a9832f;font-size:10px;font-weight:700">${v.kind.toUpperCase()}</span>` : '';
    return `<div class="box"><div class="num">${i + 1}</div><h3>${esc(b.title)}${kind}</h3><p>${esc(v && v.text.trim() ? v.text.trim() : '—')}</p></div>`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Helvetica,Arial,sans-serif;background:#0a1424;color:#f3ecd9;margin:0;padding:36px}
    .eyebrow{color:#c9a24b;letter-spacing:3px;font-size:10px;font-weight:700}
    h1{font-family:Georgia,serif;font-weight:600;font-size:34px;margin:8px 0 4px}
    .tag{color:#9fb0c8;margin:0 0 24px}
    .grid{display:flex;flex-wrap:wrap;gap:12px}
    .box{width:47%;background:#0e1b31;border:1px solid #263b63;border-radius:14px;padding:14px;box-sizing:border-box}
    .num{display:inline-block;background:#c9a24b;color:#14100a;font-weight:800;border-radius:50%;width:20px;height:20px;text-align:center;line-height:20px;font-size:11px}
    h3{margin:8px 0 4px;font-size:14px} p{margin:0;color:#c3cede;font-size:12.5px;line-height:1.5}
    .test{margin-top:18px;background:rgba(201,162,75,.12);border:1px solid #c9a24b;border-radius:14px;padding:14px}
    .foot{margin-top:22px;color:#7e90ad;font-size:11px}
  </style></head><body>
    <div class="eyebrow">LEAN MODEL CANVAS · V${plan.version}</div>
    <h1>${esc(plan.name)}</h1><p class="tag">${esc(plan.tagline)}</p>
    <div class="grid">${rows}</div>
    ${plan.nextTest ? `<div class="test"><b style="color:#e8c877">Next test:</b> ${esc(plan.nextTest)}</div>` : ''}
    <div class="foot">Made with LeanPlan · ${new Date().toLocaleDateString()}</div>
  </body></html>`;
}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [plans, setPlans] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [tab, setTab] = useState('home');
  const [step, setStep] = useState(0);
  const [newName, setNewName] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const noticeTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) {
            setPlans(parsed);
            setActiveId(parsed[0].id);
            setLoaded(true);
            return;
          }
        }
      } catch (e) { /* fall through to seed */ }
      const seeds = seedPlans();
      setPlans(seeds);
      setActiveId(seeds[0].id);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(plans)).catch(() => {});
  }, [plans, loaded]);

  const plan = useMemo(
    () => plans.find((p) => p.id === activeId) || plans[0] || null,
    [plans, activeId]
  );

  function flash(msg) {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 2600);
  }
  function updatePlan(id, patch) {
    setPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p))
    );
  }
  function updateBlock(key, patch) {
    if (!plan) return;
    updatePlan(plan.id, {
      blocks: { ...plan.blocks, [key]: { ...plan.blocks[key], ...patch } },
    });
  }
  function createPlan(name, tagline, fill) {
    const p = makePlan(name, tagline, fill, 1);
    setPlans((prev) => [p, ...prev]);
    setActiveId(p.id);
    setStep(0);
    setTab('guide');
    flash('New plan created — answer question 1');
  }
  function duplicatePlan(source) {
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    copy.version = (source.version || 1) + 1;
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();
    setPlans((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    flash(`Saved as ${copy.name} v${copy.version}`);
  }
  function deletePlan(id) {
    setPlans((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeId === id && next.length) setActiveId(next[0].id);
      return next.length ? next : [makePlan('New business plan', '', null, 1)];
    });
    setConfirmDeleteId(null);
    flash('Plan deleted');
  }
  async function exportPdf() {
    if (!plan) return;
    try {
      const { uri } = await Print.printToFileAsync({ html: pdfHtml(plan) });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `${plan.name} — Lean Canvas` });
      } else {
        flash('PDF created on this device');
      }
    } catch (e) {
      flash('PDF export failed — try Share summary instead');
    }
  }
  async function shareSummary() {
    if (!plan) return;
    try { await Share.share({ message: summaryText(plan), title: `${plan.name} — Lean Canvas` }); }
    catch (e) { /* user cancelled */ }
  }
  async function copySummary() {
    if (!plan) return;
    await Clipboard.setStringAsync(summaryText(plan));
    flash('Summary copied — paste it anywhere');
  }

  if (!loaded || !plan) {
    return (
      <SafeAreaView style={[styles.root, styles.center]}>
        <StatusBar style="light" />
        <ActivityIndicator color={C.gold} size="large" />
        <Text style={[styles.muted, { marginTop: 12 }]}>Loading your plans…</Text>
      </SafeAreaView>
    );
  }

  const done = doneCount(plan);
  const pct = Math.round((done / 9) * 100);
  const guesses = guessBlocks(plan);
  const block = BLOCKS[step];
  const blockValue = plan.blocks[block.key] || { text: '', kind: '' };
  const nextEmpty = BLOCKS.findIndex((b) => !plan.blocks[b.key].text.trim());

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {tab === 'home' && (
            <View>
              <View style={styles.topRow}>
                <Text style={styles.logo}>Lean<Text style={{ color: C.gold }}>Plan</Text></Text>
                <View style={styles.avatar}><Text style={styles.avatarText}>H</Text></View>
              </View>
              <Text style={styles.eyebrow}>PREMIUM BUSINESS PLANNER</Text>
              <Text style={styles.h1}>Your business,{'\n'}<Text style={styles.h1em}>on one page.</Text></Text>
              <Text style={styles.sub}>
                Answer 9 guided questions. Get a clear plan you can test, share and improve.
              </Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{plan.name}</Text>
                    <Text style={styles.meta}>{plan.tagline || 'Lean Canvas'} · v{plan.version}</Text>
                  </View>
                  <View style={styles.pill}><Text style={styles.pillText}>{done} of 9 done</Text></View>
                </View>
                <View style={styles.bar}><View style={[styles.barFill, { width: `${pct}%` }]} /></View>
                <Text style={styles.meta}>
                  {nextEmpty >= 0
                    ? `Next: ${BLOCKS[nextEmpty].title}`
                    : 'All 9 blocks complete'}
                  {plan.nextTest ? ` · Next test: ${plan.nextTest}` : ''}
                </Text>
                <Pressable
                  style={styles.btnGold}
                  onPress={() => { setStep(nextEmpty >= 0 ? nextEmpty : 0); setTab('guide'); }}
                >
                  <Text style={styles.btnGoldText}>Continue plan →</Text>
                </Pressable>
              </View>

              <Text style={styles.section}>START A NEW PLAN</Text>
              <TextInput
                style={styles.nameInput}
                value={newName}
                onChangeText={setNewName}
                placeholder="Business / idea name…"
                placeholderTextColor={C.faint}
              />
              <Pressable
                style={styles.btnIvory}
                onPress={() => { createPlan(newName.trim() || 'New business plan', '', null); setNewName(''); }}
              >
                <Text style={styles.btnIvoryText}>+ Blank canvas</Text>
              </Pressable>

              <Text style={styles.section}>OR START FROM A TEMPLATE</Text>
              <View style={styles.tempGrid}>
                {TEMPLATES.map((t) => (
                  <Pressable
                    key={t.id}
                    style={styles.temp}
                    onPress={() => createPlan(newName.trim() || t.planName, t.sub, t.fill)}
                  >
                    <Text style={styles.tempName}>{t.name}</Text>
                    <Text style={styles.meta}>{t.sub}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.section}>MY PLANS</Text>
              {plans.map((p) => {
                const d = doneCount(p);
                const isActive = p.id === plan.id;
                return (
                  <Pressable
                    key={p.id}
                    style={[styles.planRow, isActive && styles.planRowActive]}
                    onPress={() => { setActiveId(p.id); setTab('canvas'); }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.planName}>{p.name} <Text style={styles.meta}>v{p.version}</Text></Text>
                      <Text style={styles.meta}>{d} of 9 blocks · {Math.round((d / 9) * 100)}%</Text>
                      <View style={[styles.bar, { marginTop: 8, marginBottom: 0 }]}>
                        <View style={[styles.barFill, { width: `${(d / 9) * 100}%` }]} />
                      </View>
                    </View>
                    <Pressable style={styles.smallBtn} onPress={() => duplicatePlan(p)}>
                      <Text style={styles.smallBtnText}>Duplicate</Text>
                    </Pressable>
                    <Pressable
                      style={styles.smallBtn}
                      onPress={() => (confirmDeleteId === p.id ? deletePlan(p.id) : setConfirmDeleteId(p.id))}
                    >
                      <Text style={[styles.smallBtnText, confirmDeleteId === p.id && { color: '#ff9d8a' }]}>
                        {confirmDeleteId === p.id ? 'Sure?' : 'Delete'}
                      </Text>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}

          {tab === 'canvas' && (
            <View>
              <View style={styles.topRow}>
                <Text style={styles.logoSmall}>{plan.name}</Text>
                <View style={styles.pill}><Text style={styles.pillText}>One-page canvas</Text></View>
              </View>
              <Text style={styles.eyebrow}>LEAN MODEL CANVAS</Text>
              <Text style={styles.h2}>The 9 blocks</Text>
              <Text style={styles.sub}>Tap any block to edit it. Numbers show the smart order to fill.</Text>
              <View style={styles.grid}>
                {BLOCKS.map((b, i) => {
                  const v = plan.blocks[b.key];
                  const filled = v && v.text.trim();
                  return (
                    <Pressable
                      key={b.key}
                      style={[styles.blk, b.key === 'uvp' && styles.blkWide]}
                      onPress={() => { setStep(i); setTab('guide'); }}
                    >
                      <View style={styles.rowBetween}>
                        <View style={styles.num}><Text style={styles.numText}>{i + 1}</Text></View>
                        {filled ? <Text style={styles.tick}>✓</Text> : null}
                      </View>
                      <Text style={styles.blkTitle}>{b.title}</Text>
                      <Text style={styles.blkText} numberOfLines={4}>
                        {filled ? v.text.trim() : b.placeholder}
                      </Text>
                      {filled && v.kind ? (
                        <Text style={styles.kindTag}>{v.kind === 'fact' ? 'FACT' : 'GUESS — TEST IT'}</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
              <Pressable style={[styles.btnGold, { marginTop: 14 }]} onPress={() => setTab('plan')}>
                <Text style={styles.btnGoldText}>See business plan summary →</Text>
              </Pressable>
            </View>
          )}

          {tab === 'guide' && (
            <View>
              <View style={styles.topRow}>
                <Text style={styles.logoSmall}>{plan.name}</Text>
                <View style={styles.pill}><Text style={styles.pillText}>Step {step + 1} of 9</Text></View>
              </View>
              <View style={styles.steps}>
                {BLOCKS.map((b, i) => (
                  <Pressable
                    key={b.key}
                    style={[styles.stepBar, i <= step && styles.stepBarOn]}
                    onPress={() => setStep(i)}
                  />
                ))}
              </View>
              <Text style={styles.eyebrow}>{block.title.toUpperCase()}</Text>
              <Text style={styles.question}>{block.q}</Text>
              <Text style={styles.sub}>
                Formula: <Text style={{ color: C.goldLight, fontWeight: '700' }}>{block.formula}</Text>
              </Text>
              <TextInput
                style={styles.bigInput}
                value={blockValue.text}
                onChangeText={(text) => updateBlock(block.key, { text })}
                placeholder={block.placeholder}
                placeholderTextColor={C.faint}
                multiline
                textAlignVertical="top"
              />
              <View style={styles.toggle}>
                {[
                  { id: 'fact', label: 'Fact — I have proof' },
                  { id: 'guess', label: 'Guess — need to test' },
                ].map((o) => (
                  <Pressable
                    key={o.id}
                    style={[styles.toggleBtn, blockValue.kind === o.id && styles.toggleBtnOn]}
                    onPress={() => updateBlock(block.key, { kind: blockValue.kind === o.id ? '' : o.id })}
                  >
                    <Text style={[styles.toggleText, blockValue.kind === o.id && styles.toggleTextOn]}>
                      {o.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.hint}>
                <Text style={styles.hintText}>
                  <Text style={{ fontWeight: '800', color: C.goldLight }}>Example: </Text>
                  {block.example}
                </Text>
                <Text style={[styles.hintText, { marginTop: 8 }]}>
                  <Text style={{ fontWeight: '800', color: C.goldLight }}>Coach tip: </Text>
                  {block.tip}
                </Text>
              </View>
              <Text style={[styles.meta, { textAlign: 'center', marginBottom: 10 }]}>
                Saved automatically on this phone
              </Text>
              <View style={styles.navBtns}>
                <Pressable
                  style={[styles.btnGhost, { flex: 1 }]}
                  onPress={() => (step > 0 ? setStep(step - 1) : setTab('canvas'))}
                >
                  <Text style={styles.btnGhostText}>{step > 0 ? '← Back' : 'Canvas'}</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnGold, { flex: 2, marginTop: 0 }]}
                  onPress={() => (step < 8 ? setStep(step + 1) : setTab('plan'))}
                >
                  <Text style={styles.btnGoldText}>
                    {step < 8 ? `Save & next: ${BLOCKS[step + 1].short} →` : 'Finish — see plan →'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {tab === 'plan' && (
            <View>
              <View style={styles.topRow}>
                <Text style={styles.logoSmall}>{plan.name}</Text>
                <View style={styles.pill}><Text style={styles.pillText}>Ready to share</Text></View>
              </View>
              <View style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View style={styles.ring}><Text style={styles.ringText}>{pct}%</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {pct === 100 ? 'Complete canvas' : pct >= 60 ? 'Strong start' : 'Keep going'}
                    </Text>
                    <Text style={styles.meta}>
                      {done} of 9 blocks complete.{'\n'}
                      {guesses.length
                        ? `${guesses.length} guess${guesses.length > 1 ? 'es' : ''} still need a real test.`
                        : 'No untested guesses marked.'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.card}>
                {BLOCKS.map((b) => (
                  <View key={b.key} style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>{b.short}</Text>
                    <Text style={styles.summaryValue}>
                      {plan.blocks[b.key].text.trim() || '— not filled yet'}
                    </Text>
                  </View>
                ))}
              </View>

              <Text style={styles.section}>RISKIEST GUESS → NEXT TEST</Text>
              {guesses.length ? (
                <View style={styles.chipWrap}>
                  {guesses.map((b) => (
                    <Pressable
                      key={b.key}
                      style={[styles.chip, plan.riskiest === b.key && styles.chipOn]}
                      onPress={() => updatePlan(plan.id, { riskiest: b.key })}
                    >
                      <Text style={[styles.chipText, plan.riskiest === b.key && styles.chipTextOn]}>
                        {b.short}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Text style={styles.meta}>
                  Mark a block as “Guess” in the Guide, then pick the riskiest one here.
                </Text>
              )}
              <TextInput
                style={[styles.bigInput, { minHeight: 76, marginTop: 12 }]}
                value={plan.nextTest}
                onChangeText={(nextTest) => updatePlan(plan.id, { nextTest })}
                placeholder="Next test: e.g. Send 10 demos this week, measure replies…"
                placeholderTextColor={C.faint}
                multiline
                textAlignVertical="top"
              />

              <Pressable style={[styles.btnGold, { marginTop: 16 }]} onPress={exportPdf}>
                <Text style={styles.btnGoldText}>Export one-page PDF</Text>
              </Pressable>
              <Pressable style={styles.btnGhost} onPress={shareSummary}>
                <Text style={styles.btnGhostText}>Share summary</Text>
              </Pressable>
              <Pressable style={styles.btnGhost} onPress={copySummary}>
                <Text style={styles.btnGhostText}>Copy summary</Text>
              </Pressable>
              <Pressable style={styles.btnIvory} onPress={() => duplicatePlan(plan)}>
                <Text style={styles.btnIvoryText}>Duplicate as v{plan.version + 1}</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>

        {notice ? (
          <View style={styles.notice}><Text style={styles.noticeText}>{notice}</Text></View>
        ) : null}

        <View style={styles.bottomNav}>
          {[
            { id: 'home', label: 'Home', icon: '⌂' },
            { id: 'canvas', label: 'Canvas', icon: '▦' },
            { id: 'guide', label: 'Guide', icon: '➜' },
            { id: 'plan', label: 'Plan', icon: '▤' },
          ].map((n) => (
            <Pressable
              key={n.id}
              style={[styles.navItem, tab === n.id && styles.navItemOn]}
              onPress={() => setTab(n.id)}
            >
              <Text style={[styles.navIcon, tab === n.id && styles.navOn]}>{n.icon}</Text>
              <Text style={[styles.navLabel, tab === n.id && styles.navOn]}>{n.label}</Text>
            </Pressable>
          ))}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 18, paddingBottom: 28 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  logo: { color: C.ivory, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  logoSmall: { color: C.ivory, fontSize: 18, fontWeight: '800', flex: 1 },
  avatar: {
    width: 37, height: 37, borderRadius: 19, borderWidth: 2, borderColor: C.gold,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: C.goldLight, fontWeight: '800' },
  eyebrow: { color: C.gold, fontSize: 10.5, fontWeight: '800', letterSpacing: 2.2, marginBottom: 8 },
  h1: { fontFamily: SERIF, color: '#f7f1de', fontSize: 32, lineHeight: 37, marginBottom: 8 },
  h1em: { color: C.goldLight, fontStyle: 'italic' },
  h2: { fontFamily: SERIF, color: '#f7f1de', fontSize: 27, marginBottom: 6 },
  question: { fontFamily: SERIF, color: '#f7f1de', fontSize: 26, lineHeight: 32, marginBottom: 8 },
  sub: { color: C.muted, fontSize: 14, lineHeight: 21, marginBottom: 16 },
  meta: { color: '#93a5c0', fontSize: 12.5, lineHeight: 18 },
  muted: { color: C.muted, fontSize: 14 },
  card: {
    backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
    borderRadius: 20, padding: 16, marginBottom: 12,
  },
  cardTitle: { color: C.ivory, fontSize: 17, fontWeight: '800' },
  pill: {
    backgroundColor: 'rgba(201,162,75,0.16)', borderWidth: 1,
    borderColor: 'rgba(201,162,75,0.45)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5,
  },
  pillText: { color: C.goldLight, fontSize: 11, fontWeight: '700' },
  bar: { height: 9, backgroundColor: '#1b2c4b', borderRadius: 99, overflow: 'hidden', marginVertical: 12 },
  barFill: { height: '100%', backgroundColor: C.gold, borderRadius: 99 },
  btnGold: {
    backgroundColor: C.gold, borderRadius: 16, paddingVertical: 15,
    alignItems: 'center', marginTop: 14,
  },
  btnGoldText: { color: C.darkText, fontWeight: '800', fontSize: 15 },
  btnIvory: {
    backgroundColor: C.ivory, borderRadius: 16, paddingVertical: 14,
    alignItems: 'center', marginTop: 10,
  },
  btnIvoryText: { color: C.bg, fontWeight: '800', fontSize: 14.5 },
  btnGhost: {
    borderWidth: 1.5, borderColor: 'rgba(201,162,75,0.55)', borderRadius: 16,
    paddingVertical: 13, alignItems: 'center', marginTop: 10,
  },
  btnGhostText: { color: C.goldLight, fontWeight: '800', fontSize: 14.5 },
  section: { color: C.ivory, fontWeight: '800', fontSize: 13, letterSpacing: 0.6, marginTop: 20, marginBottom: 10 },
  nameInput: {
    backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 14, color: C.ivory, fontSize: 15,
  },
  tempGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  temp: {
    width: '48.5%', backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
    borderRadius: 16, padding: 13,
  },
  tempName: { color: C.ivory, fontWeight: '800', fontSize: 13.5, marginBottom: 3 },
  planRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card,
    borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 14, marginBottom: 10,
  },
  planRowActive: { borderColor: C.gold },
  planName: { color: C.ivory, fontWeight: '800', fontSize: 15 },
  smallBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  smallBtnText: { color: C.goldLight, fontWeight: '700', fontSize: 12.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  blk: {
    width: '48.7%', minHeight: 118, backgroundColor: C.card, borderWidth: 1,
    borderColor: C.border, borderRadius: 16, padding: 12,
  },
  blkWide: {
    width: '100%', minHeight: 96, backgroundColor: 'rgba(201,162,75,0.14)',
    borderColor: 'rgba(201,162,75,0.55)',
  },
  num: {
    width: 21, height: 21, borderRadius: 11, backgroundColor: C.gold,
    alignItems: 'center', justifyContent: 'center', marginBottom: 7,
  },
  numText: { color: C.darkText, fontSize: 11, fontWeight: '900' },
  tick: { color: C.goldLight, fontWeight: '900', fontSize: 15 },
  blkTitle: { color: C.ivory, fontWeight: '800', fontSize: 13.5, marginBottom: 4 },
  blkText: { color: C.muted, fontSize: 12, lineHeight: 17 },
  kindTag: { color: C.gold, fontSize: 9.5, fontWeight: '900', letterSpacing: 1, marginTop: 8 },
  steps: { flexDirection: 'row', gap: 5, marginBottom: 16 },
  stepBar: { flex: 1, height: 6, borderRadius: 99, backgroundColor: '#22365c' },
  stepBarOn: { backgroundColor: C.gold },
  bigInput: {
    backgroundColor: C.card, borderWidth: 1.5, borderColor: 'rgba(201,162,75,0.6)',
    borderRadius: 16, padding: 14, color: C.ivory, fontSize: 15, lineHeight: 22, minHeight: 110,
  },
  toggle: {
    flexDirection: 'row', backgroundColor: C.card2, borderWidth: 1, borderColor: C.border,
    borderRadius: 13, padding: 4, marginVertical: 12,
  },
  toggleBtn: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  toggleBtnOn: { backgroundColor: C.gold },
  toggleText: { color: '#93a5c0', fontWeight: '700', fontSize: 12.5 },
  toggleTextOn: { color: C.darkText },
  hint: {
    backgroundColor: 'rgba(201,162,75,0.12)', borderWidth: 1,
    borderColor: 'rgba(201,162,75,0.4)', borderRadius: 16, padding: 13, marginBottom: 14,
  },
  hintText: { color: '#e6dcc0', fontSize: 13, lineHeight: 19 },
  navBtns: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  ring: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 7, borderColor: C.gold,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.card,
  },
  ringText: { color: C.goldLight, fontWeight: '900', fontSize: 16 },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between', gap: 14,
    paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#22365c',
  },
  summaryLabel: { color: C.goldLight, fontWeight: '800', fontSize: 13.5, width: 86 },
  summaryValue: { color: '#c3cede', fontSize: 13.5, lineHeight: 19, flex: 1, textAlign: 'right' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1, borderColor: C.border, borderRadius: 999,
    paddingHorizontal: 13, paddingVertical: 8, backgroundColor: C.card,
  },
  chipOn: { backgroundColor: C.gold, borderColor: C.gold },
  chipText: { color: C.muted, fontWeight: '700', fontSize: 13 },
  chipTextOn: { color: C.darkText },
  notice: {
    position: 'absolute', left: 18, right: 18, bottom: 86, backgroundColor: C.ivory,
    borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center',
  },
  noticeText: { color: C.bg, fontWeight: '700', fontSize: 13.5, textAlign: 'center' },
  bottomNav: {
    flexDirection: 'row', backgroundColor: C.bg2, borderTopWidth: 1,
    borderTopColor: '#22365c', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 14,
  },
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 12 },
  navItemOn: { backgroundColor: 'rgba(201,162,75,0.14)' },
  navIcon: { color: C.faint, fontSize: 18, marginBottom: 2 },
  navLabel: { color: C.faint, fontSize: 11.5, fontWeight: '700' },
  navOn: { color: C.goldLight },
});
