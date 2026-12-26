import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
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
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// LeanPlan v2.1 — luxury navy + champagne gold, ultra-simple flow.
// One big button -> 9 tap questions -> name your plan -> one-page plan.
// Ivory Certificate CTA, sticky typing bar above keyboard, Back/Home pills.
// Plans live on the phone (AsyncStorage). No login, no server.

const C = {
  navy: '#081222',
  navy2: '#0c1a31',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.16)',
  gold: '#c9a24b',
  goldLight: '#f0d48a',
  goldPale: '#f7e7b4',
  ivory: '#f8f1de',
  muted: '#aebdd4',
  faint: '#7f94b4',
  dark: '#0a1424',
  paper: '#fdf9ef',
  paperInk: '#16233c',
  paperGold: '#a07c2c',
};
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const KEY = 'leanplan.plans.v2'; // keep: existing plans must survive updates
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

const QUESTIONS = [
  { label: 'Customer', q: 'Who will buy from you?', help: 'Tap one. You can change it anytime.', choices: [
    ['Local shops & services', 'Salon, clinic, repair, cleaning', 'storefront-outline'],
    ['Online buyers', 'People who buy on phone', 'earth'],
    ['Students', 'School & college students', 'book-open-outline'],
    ['Families', 'Homes near you', 'home-outline'],
  ]},
  { label: 'Problem', q: 'What is their problem?', help: 'What makes their life hard today?', choices: [
    ['They waste time', 'Slow, manual work', 'clock-outline'],
    ['It costs too much', 'They pay more than needed', 'cash'],
    ['No good help', 'Hard to find trusted people', 'account-group-outline'],
    ['They lose customers', 'No online presence', 'chart-line'],
  ]},
  { label: 'Why you', q: 'Why will they choose you?', help: 'Your one best reason.', choices: [
    ['Best price', 'More value for money', 'tag-outline'],
    ['Fast service', 'Done quickly, no waiting', 'lightning-bolt-outline'],
    ['Best quality', 'Premium work, every time', 'diamond-stone'],
    ['Easy & simple', 'No confusion at all', 'heart-outline'],
  ]},
  { label: 'You give', q: 'What will you give them?', help: 'What do they get from you?', choices: [
    ['A service', 'You do the work for them', 'tools'],
    ['A product', 'Something they can buy', 'package-variant-closed'],
    ['An app / website', 'Digital product', 'cellphone'],
    ['Food / delivery', 'Fresh, at their door', 'food-outline'],
  ]},
  { label: 'Find you', q: 'How will people find you?', help: 'Where will customers see you first?', choices: [
    ['Instagram / WhatsApp', 'Social media first', 'message-outline'],
    ['Google search', 'They search, you appear', 'magnify'],
    ['Friends tell friends', 'Word of mouth', 'account-group-outline'],
    ['My shop / office', 'Walk-in customers', 'storefront-outline'],
  ]},
  { label: 'Money', q: 'How will you earn money?', help: 'How do people pay you?', choices: [
    ['Pay per order', 'Every sale earns', 'wallet-outline'],
    ['Monthly plan', 'Regular monthly income', 'calendar-month-outline'],
    ['One-time payment', 'Pay once, done', 'cash'],
    ['Commission', 'You earn a share', 'chart-line'],
  ]},
  { label: 'Cost', q: 'What will it cost you?', help: 'Your main monthly cost.', choices: [
    ['Almost nothing', 'Start with zero', 'star-outline'],
    ['Tools & apps', 'Software and subscriptions', 'tools'],
    ['Staff / help', 'People who work with you', 'account-group-outline'],
    ['Ads & travel', 'Marketing and visits', 'lightning-bolt-outline'],
  ]},
  { label: 'Success', q: 'How will you know it is working?', help: 'One number you will watch.', choices: [
    ['Number of customers', 'More buyers every month', 'account-group-outline'],
    ['Money earned', 'Revenue growth', 'cash'],
    ['Repeat buyers', 'They come back again', 'repeat'],
    ['Good reviews', 'People praise your work', 'star-outline'],
  ]},
  { label: 'Special', q: 'What is special about you?', help: 'Something others cannot copy easily.', choices: [
    ['My skill', 'Years of experience', 'diamond-stone'],
    ['My low price', 'Nobody beats my price', 'tag-outline'],
    ['My speed', 'Fastest in my area', 'lightning-bolt-outline'],
    ['People trust me', 'Strong name & reputation', 'shield-check-outline'],
  ]},
];

const seed = () => [
  { id: 'seed-bizguides', name: 'BizGuides', sub: 'Websites for local businesses', updated: Date.now() - 86400000,
    answers: ['Local shops & services', 'They lose customers', 'Easy & simple', 'An app / website', 'Instagram / WhatsApp', 'One-time payment', 'Tools & apps', '', ''] },
  { id: 'seed-wedding', name: 'Wedding Video', sub: 'Invitation videos for couples', updated: Date.now() - 172800000,
    answers: ['Families', 'They waste time', 'Best quality', 'A service', 'Instagram / WhatsApp', '', '', '', ''] },
];
const doneCount = (p) => p.answers.filter((a) => a && a.trim()).length;
const planText = (p) =>
  `${p.name} — One-Page Business Plan\n` +
  QUESTIONS.map((q, i) => `${q.label}: ${p.answers[i] || '—'}`).join('\n') +
  `\n\nPrepared with LeanPlan`;

// ---- Name suggestions from answers -------------------------------------
const STOP = new Set(('the and for with from cost costs producing production best quality fast service services good help ' +
  'my our your their they them this that will would more most very much many make made making sell selling buy buying ' +
  'people customers customer local online business plan work working give gives get gets new nothing almost').split(' '));
const isChoice = (i, v) => QUESTIONS[i].choices.some(([t]) => t === v);

function keywordFromAnswers(answers) {
  // Prefer a notable word from the user's own typed answers
  // (e.g. "Mushroom" from "Cost of producing Mushroom").
  const priority = [6, 3, 2, 1, 0, 8, 4, 5, 7];
  let best = null;
  for (const i of priority) {
    const v = (answers[i] || '').trim();
    if (!v || isChoice(i, v)) continue;
    const words = v.split(/[^A-Za-z]+/).filter(Boolean);
    words.forEach((w, idx) => {
      const lw = w.toLowerCase();
      if (w.length < 4 || STOP.has(lw)) return;
      let score = w.length + (priority.length - priority.indexOf(i));
      if (/^[A-Z]/.test(w) && idx > 0) score += 12; // capitalised mid-sentence = a name/thing
      if (!best || score > best.score) best = { word: w[0].toUpperCase() + w.slice(1), score };
    });
  }
  if (best) return best.word;
  // Fallback from tapped choices.
  const give = answers[3] || '';
  if (give === 'Food / delivery') return 'Food';
  if (give === 'An app / website') return 'App';
  if (give === 'A product') return 'Product';
  if (give === 'A service') return 'Service';
  const cust = answers[0] || '';
  if (cust === 'Online buyers') return 'Online';
  if (cust === 'Students') return 'Student';
  if (cust === 'Families') return 'Family';
  if (cust === 'Local shops & services') return 'Local';
  return null;
}

function nameSuggestions(answers) {
  const kw = keywordFromAnswers(answers);
  if (!kw) {
    return [
      ['My Business Plan', 'Simple and clear'],
      ['My New Business', 'Fresh start name'],
      ['Business Plan 2026', 'With this year'],
    ];
  }
  return [
    [`${kw} Business Plan`, 'Made from your answers'],
    [`${kw} Co.`, 'Short brand-style name'],
    [`My ${kw} Business`, 'Personal and simple'],
  ];
}

// ---- Shared premium pieces ----------------------------------------------

// Button C · Ivory Certificate — main CTA everywhere.
function IvoryCTA({ label, sub, arrow = '→', onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
      <LinearGradient colors={['#fffdf4', '#f7edd3', '#efe2c2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
        <View style={s.ctaRing} pointerEvents="none" />
        <View style={{ flex: 1 }}>
          <Text style={s.ctaText}>{label}</Text>
          {!!sub && <Text style={s.ctaSub}>{sub}</Text>}
        </View>
        <LinearGradient colors={['#f9e9b8', '#c9a24b', '#8a671f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.ctaArrow}>
          <Text style={s.ctaArrowText}>{arrow}</Text>
        </LinearGradient>
      </LinearGradient>
    </Pressable>
  );
}

// Glass Back / Home pill — gold fill + shrink on press.
function NavPill({ icon, label, home, onPress }) {
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <View style={[s.pill, home && s.pillHome, pressed && s.pillPressed]}>
          <MaterialCommunityIcons name={icon} size={18} color={pressed ? C.dark : home ? C.goldLight : C.ivory} />
          <Text style={[s.pillText, home && !pressed && { color: C.goldLight }, pressed && { color: C.dark }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Plan-screen ghost button — fixed height, centred one line, gold press.
function GhostBtn({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }}>
      {({ pressed }) => (
        <View style={[s.ghost, pressed && s.ghostPressed]}>
          <MaterialCommunityIcons name={icon} size={19} color={pressed ? C.dark : C.goldLight} />
          <Text numberOfLines={1} style={[s.ghostText, pressed && { color: C.dark }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function App() {
  const [plans, setPlans] = useState(null);
  const [screen, setScreen] = useState('home'); // home | q | name | plan
  const [currentId, setCurrentId] = useState(null);
  const [step, setStep] = useState(0);
  const [own, setOwn] = useState('');
  const [ownName, setOwnName] = useState('');
  const [selName, setSelName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const editFromPlan = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        setPlans(raw ? JSON.parse(raw) : seed());
      } catch { setPlans(seed()); }
    })();
  }, []);

  useEffect(() => {
    if (plans) AsyncStorage.setItem(KEY, JSON.stringify(plans)).catch(() => {});
  }, [plans]);

  useEffect(() => {
    fade.setValue(0); rise.setValue(16);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 420, useNativeDriver: true }),
    ]).start();
  }, [screen, step]);

  const current = plans?.find((p) => p.id === currentId) || null;

  const updatePlan = (id, patch) =>
    setPlans((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch, updated: Date.now() } : p)));

  const goHome = () => { setOwn(''); setOwnName(''); editFromPlan.current = false; setScreen('home'); };

  const startNew = () => {
    const p = { id: `p${Date.now()}`, name: 'My Business Plan', sub: 'New plan', updated: Date.now(), answers: Array(9).fill('') };
    setPlans((ps) => [p, ...ps]);
    editFromPlan.current = false;
    setCurrentId(p.id); setStep(0); setOwn(''); setScreen('q');
  };

  const openPlan = (p) => {
    setCurrentId(p.id);
    editFromPlan.current = false;
    const firstEmpty = p.answers.findIndex((a) => !a || !a.trim());
    if (doneCount(p) === 9) setScreen('plan');
    else { setStep(firstEmpty === -1 ? 0 : firstEmpty); setOwn(''); setScreen('q'); }
  };

  const setAnswer = (value) => {
    if (!current) return null;
    const answers = [...current.answers];
    answers[step] = value;
    updatePlan(current.id, { answers });
    return answers;
  };

  // After question 9: naming step, unless editing an already-named plan.
  const finishQuestions = (answers) => {
    const custom = current && current.name && current.name.trim() && current.name.trim() !== 'My Business Plan';
    if (editFromPlan.current && custom) { setScreen('plan'); return; }
    const sugs = nameSuggestions(answers || current?.answers || []);
    setSelName(custom ? current.name : sugs[0][0]);
    setOwnName('');
    setScreen('name');
  };

  const next = () => {
    const answers = own.trim() ? setAnswer(own.trim()) : current?.answers;
    setOwn('');
    if (step === 8) finishQuestions(answers); else setStep(step + 1);
  };
  const skip = () => {
    const answers = setAnswer('');
    setOwn('');
    if (step === 8) finishQuestions(answers); else setStep(step + 1);
  };
  const back = () => {
    setOwn(''); setOwnName('');
    if (screen === 'plan') goHome();
    else if (screen === 'name') { setStep(8); setScreen('q'); }
    else if (step === 0) goHome();
    else setStep(step - 1);
  };

  // Android hardware back = same simple logic. Home = default (exit).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      back();
      return true;
    });
    return () => sub.remove();
  });

  const confirmName = () => {
    if (!current) return;
    const name = ownName.trim() || selName || 'My Business Plan';
    const sub = !current.sub || current.sub === 'New plan'
      ? (current.answers[3] || 'Business plan')
      : current.sub;
    updatePlan(current.id, { name, sub });
    setOwnName('');
    setScreen('plan');
  };

  const sharePlan = async () => { if (current) { try { await Share.share({ message: planText(current) }); } catch {} } };
  const pdfPlan = async () => {
    if (!current) return;
    const rows = QUESTIONS.map((q, i) =>
      `<tr><td style="color:#a07c2c;font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:11px;padding:10px 14px 10px 0;vertical-align:top;width:110px">${q.label}</td><td style="padding:10px 0;border-bottom:1px solid #e9ddbd;font-size:15px">${(current.answers[i] || '—').replace(/</g, '&lt;')}</td></tr>`).join('');
    const html = `<div style="font-family:Georgia,serif;background:#fdf9ef;color:#16233c;padding:44px;border:2px solid #c9a24b">
      <div style="text-align:center;color:#a07c2c;letter-spacing:3px;font-size:11px;text-transform:uppercase">LeanPlan · One-Page Plan</div>
      <h1 style="text-align:center;margin:10px 0 4px">${current.name.replace(/</g, '&lt;')}</h1>
      <div style="text-align:center;color:#c9a24b">◆</div>
      <table style="width:100%;border-collapse:collapse;margin-top:14px">${rows}</table>
      <div style="margin-top:22px;color:#8a7a52;font-size:11px;letter-spacing:1.5px;text-transform:uppercase">Prepared with LeanPlan</div></div>`;
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
    } catch {}
  };

  if (!plans) {
    return (
      <View style={[s.root, s.center]}>
        <StatusBar style="light" />
        <Text style={s.loading}>LeanPlan</Text>
      </View>
    );
  }

  const suggestions = current ? nameSuggestions(current.answers) : [];

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <LinearGradient colors={['#0e1e3a', '#081222', '#050d1a']} style={StyleSheet.absoluteFill} />
      <View style={s.glow} />
      <View style={s.glow2} />
      <View style={s.frame} pointerEvents="none" />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Animated.View style={{ flex: 1, opacity: fade, transform: [{ translateY: rise }] }}>

            {screen === 'home' && (
              <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={s.topRow}>
                  <View style={s.brandRow}>
                    <LinearGradient colors={['#f4dc96', '#c9a24b', '#a87f2e']} style={s.coin}>
                      <View style={s.coinInner}><Text style={s.coinText}>LP</Text></View>
                    </LinearGradient>
                    <View>
                      <Text style={s.brand}>Lean<Text style={{ color: C.goldLight }}>Plan</Text></Text>
                      <Text style={s.tag}>BUSINESS, MADE SIMPLE</Text>
                    </View>
                  </View>
                  <View style={s.est}><Text style={s.estText}>EST. 2026</Text></View>
                </View>

                <View style={s.eyebrowRow}><View style={s.eyebrowLine} /><Text style={s.eyebrow}>YOUR BUSINESS PLAN</Text><View style={[s.eyebrowLine, { flex: 1, opacity: 0.4 }]} /></View>
                <Text style={s.h1}>One page.{'\n'}Nine questions.{'\n'}<Text style={s.h1Gold}>Zero confusion.</Text></Text>
                <Text style={s.lead}>Answer by tapping. In two minutes, your full business plan is ready to share.</Text>

                <IvoryCTA label="MAKE MY PLAN" sub="9 easy questions · 2 minutes" onPress={startNew} />
                <View style={s.noteRow}>
                  <Text style={[s.note, { color: C.goldLight, fontWeight: '800' }]}>FREE</Text>
                  <Text style={s.note}>WORKS OFFLINE</Text>
                  <Text style={s.note}>NO SIGN-UP</Text>
                </View>

                <View style={s.secRow}><Text style={s.secTitle}>My plans</Text><Text style={s.secLink}>SEE ALL</Text></View>
                {plans.map((p) => (
                  <Pressable key={p.id} onPress={() => openPlan(p)} onLongPress={() => setConfirmDelete(p.id)} style={s.planCard}>
                    <View style={s.ring}><View style={s.ringInner}><Text style={s.ringText}>{doneCount(p)}/9</Text></View></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.planName}>{p.name}</Text>
                      <Text style={s.planSub}>{p.sub || 'Business plan'}</Text>
                    </View>
                    {confirmDelete === p.id ? (
                      <Pressable onPress={() => { setPlans((ps) => ps.filter((x) => x.id !== p.id)); setConfirmDelete(null); }} style={s.deleteBtn}>
                        <Text style={s.deleteText}>Delete?</Text>
                      </Pressable>
                    ) : (
                      <View style={s.chev}><Text style={s.chevText}>›</Text></View>
                    )}
                  </Pressable>
                ))}
                <Text style={s.hint}>Long-press a plan to delete it.</Text>
              </ScrollView>
            )}

            {screen === 'q' && current && (
              <View style={{ flex: 1 }}>
                <View style={s.headerPad}>
                  <View style={s.topRow}>
                    <NavPill icon="arrow-left" label="Back" onPress={back} />
                    <View style={{ alignItems: 'center' }}>
                      <Text style={s.stepLabel}>QUESTION</Text>
                      <Text style={s.stepNum}>{step + 1} of 9</Text>
                    </View>
                    <NavPill icon="home-outline" label="Home" home onPress={goHome} />
                  </View>
                  <View style={s.track}>
                    <LinearGradient colors={['#a87f2e', '#f7e3a1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                      style={[s.trackFill, { width: `${((step + 1) / 9) * 100}%` }]} />
                    <View style={[s.diamond, { left: `${((step + 1) / 9) * 100}%` }]} />
                  </View>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={s.qScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  <Text style={s.chapter}>— Chapter {ROMAN[step]}</Text>
                  <Text style={s.question}>{QUESTIONS[step].q}</Text>
                  <Text style={s.help}>{QUESTIONS[step].help}</Text>

                  {QUESTIONS[step].choices.map(([title, sub, icon]) => {
                    const sel = current.answers[step] === title;
                    const inner = (
                      <>
                        <View style={[s.choiceIcon, sel && s.choiceIconSel]}>
                          <View style={[s.choiceIconInner, sel && s.choiceIconInnerSel]}>
                            <MaterialCommunityIcons name={icon} size={24} color={C.goldLight} />
                          </View>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[s.choiceTitle, sel && { color: C.dark }]}>{title}</Text>
                          <Text style={[s.choiceSub, sel && { color: '#4c3f1d' }]}>{sub}</Text>
                        </View>
                        <View style={[s.check, sel && s.checkSel]}>{sel && <Text style={s.checkText}>✓</Text>}</View>
                      </>
                    );
                    return (
                      <Pressable key={title} onPress={() => { setAnswer(title); setOwn(''); }}>
                        {sel ? (
                          <LinearGradient colors={['#f9e9b8', '#e8c877', '#d4af37']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.choice, s.choiceSel]}>
                            {inner}
                          </LinearGradient>
                        ) : (
                          <View style={s.choice}>{inner}</View>
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Sticky footer: typing bar pinned above the keyboard */}
                <View style={s.footer}>
                  <View style={s.stickyBar}>
                    <TextInput
                      value={own}
                      onChangeText={setOwn}
                      placeholder="Or write your own answer…"
                      placeholderTextColor="#7188a9"
                      style={s.stickyInput}
                      returnKeyType="done"
                      onSubmitEditing={next}
                    />
                    <Pressable onPress={next} style={({ pressed }) => [pressed && { transform: [{ scale: 0.95 }] }]}>
                      <LinearGradient colors={['#fffdf4', '#efe2c2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.nextBtn}>
                        <Text style={s.nextText}>{step === 8 ? 'See Plan ✓' : 'Next →'}</Text>
                        <Text style={s.nextSub}>Question {step + 1} of 9</Text>
                      </LinearGradient>
                    </Pressable>
                  </View>
                  <Pressable onPress={skip}><Text style={s.skip}>SKIP THIS QUESTION</Text></Pressable>
                </View>
              </View>
            )}

            {screen === 'name' && current && (
              <View style={{ flex: 1 }}>
                <View style={s.headerPad}>
                  <View style={s.topRow}>
                    <NavPill icon="arrow-left" label="Back" onPress={back} />
                    <View style={s.badge}><Text style={s.badgeText}>◆ LAST STEP</Text></View>
                    <NavPill icon="home-outline" label="Home" home onPress={goHome} />
                  </View>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={s.qScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  <Text style={[s.question, { marginTop: 18 }]}>Name your plan</Text>
                  <Text style={s.help}>Tap a ready name, or write your own below. You can change it anytime later.</Text>

                  {suggestions.map(([title, sub]) => {
                    const sel = !ownName.trim() && selName === title;
                    const inner = (
                      <>
                        <View style={[s.choiceIcon, sel && s.choiceIconSel]}>
                          <View style={[s.choiceIconInner, sel && s.choiceIconInnerSel]}>
                            <MaterialCommunityIcons name="auto-fix" size={23} color={C.goldLight} />
                          </View>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[s.choiceTitle, sel && { color: C.dark }]}>{title}</Text>
                          <Text style={[s.choiceSub, sel && { color: '#4c3f1d' }]}>{sub}</Text>
                        </View>
                        <View style={[s.check, sel && s.checkSel]}>{sel && <Text style={s.checkText}>✓</Text>}</View>
                      </>
                    );
                    return (
                      <Pressable key={title} onPress={() => { setSelName(title); setOwnName(''); }}>
                        {sel ? (
                          <LinearGradient colors={['#f9e9b8', '#e8c877', '#d4af37']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.choice, s.choiceSel]}>
                            {inner}
                          </LinearGradient>
                        ) : (
                          <View style={s.choice}>{inner}</View>
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={s.footer}>
                  <View style={s.stickyBar}>
                    <TextInput
                      value={ownName}
                      onChangeText={setOwnName}
                      placeholder="Or write your own name…"
                      placeholderTextColor="#7188a9"
                      style={s.stickyInput}
                      returnKeyType="done"
                      onSubmitEditing={confirmName}
                    />
                  </View>
                  <View style={{ height: 12 }} />
                  <IvoryCTA
                    label="SEE MY PLAN"
                    sub={`Name: ${ownName.trim() || selName || 'My Business Plan'}`}
                    arrow="✓"
                    onPress={confirmName}
                  />
                  <View style={{ height: 8 }} />
                </View>
              </View>
            )}

            {screen === 'plan' && current && (
              <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={s.topRow}>
                  <NavPill icon="arrow-left" label="Back" onPress={back} />
                  <View style={s.badge}><Text style={s.badgeText}>◆ PLAN READY</Text></View>
                  <NavPill icon="home-outline" label="Home" home onPress={goHome} />
                </View>
                <View style={{ height: 20 }} />
                <View style={s.paper}>
                  <View style={s.paperFrame} pointerEvents="none" />
                  <View style={s.paperFrame2} pointerEvents="none" />
                  <Text style={s.paperEyebrow}>LEANPLAN · ONE-PAGE PLAN</Text>
                  <TextInput
                    value={current.name}
                    onChangeText={(t) => updatePlan(current.id, { name: t })}
                    style={s.paperTitle}
                    textAlign="center"
                  />
                  <Text style={s.renameHint}>✎ Tap name to rename</Text>
                  <View style={s.ornRow}><View style={s.ornLine} /><View style={s.ornDiamond} /><View style={s.ornLine} /></View>
                  {QUESTIONS.map((q, i) => (
                    <Pressable key={q.label} onPress={() => { editFromPlan.current = true; setStep(i); setOwn(''); setScreen('q'); }} style={s.paperRow}>
                      <Text style={s.paperLabel}>{q.label.toUpperCase()}</Text>
                      <Text style={s.paperValue}>{current.answers[i] || '— tap to answer —'}</Text>
                    </Pressable>
                  ))}
                  <Text style={s.sign}>PREPARED WITH LEANPLAN</Text>
                  <LinearGradient colors={['#f9e9b8', '#c9a24b', '#8a671f']} style={s.seal}>
                    <Text style={s.sealText}>LP</Text>
                  </LinearGradient>
                </View>

                <View style={{ height: 22 }} />
                <IvoryCTA label="SHARE PLAN" sub="Send to anyone" arrow="↗" onPress={sharePlan} />
                <View style={s.ghostRow}>
                  <GhostBtn icon="file-pdf-box" label="PDF" onPress={pdfPlan} />
                  <GhostBtn icon="plus" label="NEW PLAN" onPress={startNew} />
                  <GhostBtn icon="home-outline" label="HOME" onPress={goHome} />
                </View>
                <Text style={s.hint}>Tap any line to change that answer.</Text>
              </ScrollView>
            )}

          </Animated.View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.navy },
  center: { alignItems: 'center', justifyContent: 'center' },
  loading: { color: C.goldLight, fontFamily: SERIF, fontSize: 28 },
  glow: { position: 'absolute', right: -140, top: -140, width: 340, height: 340, borderRadius: 170, borderWidth: 1, borderColor: 'rgba(212,175,55,0.22)' },
  glow2: { position: 'absolute', right: -100, top: -100, width: 260, height: 260, borderRadius: 130, borderWidth: 1, borderColor: 'rgba(212,175,55,0.13)' },
  frame: { position: 'absolute', top: 11, left: 11, right: 11, bottom: 11, borderWidth: 1, borderColor: 'rgba(212,175,55,0.26)', borderRadius: 35 },
  scroll: { paddingHorizontal: 26, paddingTop: 22, paddingBottom: 36 },
  headerPad: { paddingHorizontal: 26, paddingTop: 22 },
  qScroll: { paddingHorizontal: 26, paddingTop: 6, paddingBottom: 14 },
  footer: { paddingHorizontal: 26, paddingTop: 10, paddingBottom: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  coin: { width: 50, height: 50, borderRadius: 25, padding: 2.5, shadowColor: C.gold, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  coinInner: { flex: 1, borderRadius: 23, backgroundColor: '#0a172c', alignItems: 'center', justifyContent: 'center' },
  coinText: { color: C.goldLight, fontFamily: SERIF, fontWeight: '700', fontSize: 17 },
  brand: { color: C.ivory, fontFamily: SERIF, fontSize: 23, fontWeight: '700' },
  tag: { color: '#8fa2bd', fontSize: 10, letterSpacing: 2.8, marginTop: 3 },
  est: { borderWidth: 1, borderColor: 'rgba(212,175,55,0.4)', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 13, backgroundColor: 'rgba(255,255,255,0.04)' },
  estText: { color: '#aebdd4', fontSize: 10.5, letterSpacing: 2.2 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 40 },
  eyebrowLine: { width: 30, height: 1, backgroundColor: C.gold },
  eyebrow: { color: C.goldLight, fontSize: 11, fontWeight: '800', letterSpacing: 3.2 },
  h1: { color: C.ivory, fontFamily: SERIF, fontSize: 43, lineHeight: 48, fontWeight: '600', marginTop: 16 },
  h1Gold: { color: C.goldLight, fontStyle: 'italic' },
  lead: { color: C.muted, fontSize: 15.5, lineHeight: 24, marginTop: 14, marginBottom: 26, maxWidth: 310 },
  // Ivory Certificate CTA
  cta: { borderRadius: 999, borderWidth: 1.5, borderColor: C.gold, paddingVertical: 8, paddingLeft: 28, paddingRight: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  ctaRing: { position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderWidth: 1, borderColor: 'rgba(201,162,75,0.35)', borderRadius: 999 },
  ctaText: { color: C.paperInk, fontSize: 16.5, fontWeight: '900', letterSpacing: 1.7 },
  ctaSub: { color: '#8a7a52', fontSize: 12.5, fontWeight: '600', marginTop: 3 },
  ctaArrow: { width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: 'rgba(255,253,244,0.65)', alignItems: 'center', justifyContent: 'center', shadowColor: '#a07c2c', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  ctaArrowText: { color: C.dark, fontSize: 21, fontWeight: '800' },
  noteRow: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 17 },
  note: { color: C.faint, fontSize: 11, letterSpacing: 1.6 },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 34, marginBottom: 13 },
  secTitle: { color: C.ivory, fontFamily: SERIF, fontSize: 19, fontWeight: '600' },
  secLink: { color: C.goldLight, fontSize: 11.5, fontWeight: '800', letterSpacing: 1.8 },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 23, padding: 17, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  ring: { width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  ringInner: { width: 45, height: 45, borderRadius: 23, backgroundColor: '#0b1930', borderWidth: 1, borderColor: 'rgba(212,175,55,0.4)', alignItems: 'center', justifyContent: 'center' },
  ringText: { color: C.goldLight, fontSize: 12.5, fontWeight: '900' },
  planName: { color: C.ivory, fontSize: 16.5, fontWeight: '700' },
  planSub: { color: '#93a7c4', fontSize: 13, marginTop: 3 },
  chev: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(212,175,55,0.5)', backgroundColor: 'rgba(212,175,55,0.08)', alignItems: 'center', justifyContent: 'center' },
  chevText: { color: C.goldLight, fontSize: 17 },
  deleteBtn: { backgroundColor: '#7a1f1f', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 },
  deleteText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  hint: { color: C.faint, fontSize: 12.5, textAlign: 'center', marginTop: 14 },
  // Glass nav pills
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1.5, borderColor: 'rgba(212,175,55,0.55)', borderRadius: 999, paddingVertical: 11, paddingLeft: 14, paddingRight: 17, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  pillHome: { backgroundColor: 'rgba(232,200,119,0.13)', borderColor: 'rgba(244,220,150,0.65)' },
  pillPressed: { backgroundColor: C.gold, borderColor: C.goldPale, transform: [{ scale: 0.93 }] },
  pillText: { color: C.ivory, fontSize: 14, fontWeight: '800' },
  stepLabel: { color: '#93a7c4', fontSize: 10.5, fontWeight: '800', letterSpacing: 2.4 },
  stepNum: { color: C.goldLight, fontFamily: SERIF, fontSize: 20, marginTop: 2 },
  track: { height: 3, backgroundColor: '#1d3050', borderRadius: 99, marginTop: 24, marginBottom: 26, marginHorizontal: 4 },
  trackFill: { height: 3, borderRadius: 99 },
  diamond: { position: 'absolute', top: -4.5, width: 12, height: 12, marginLeft: -6, backgroundColor: C.goldLight, transform: [{ rotate: '45deg' }], shadowColor: C.goldLight, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  chapter: { color: C.goldLight, fontFamily: SERIF, fontStyle: 'italic', fontSize: 15.5, marginBottom: 8 },
  question: { color: C.ivory, fontFamily: SERIF, fontSize: 34, lineHeight: 40, fontWeight: '600' },
  help: { color: C.muted, fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 23 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border, borderRadius: 23, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 15, shadowOffset: { width: 0, height: 9 }, elevation: 5 },
  choiceSel: { borderColor: '#f7e3a1', shadowColor: C.gold, shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 13 }, elevation: 11 },
  choiceIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(232,200,119,0.1)', borderWidth: 1.5, borderColor: 'rgba(244,220,150,0.55)', alignItems: 'center', justifyContent: 'center' },
  choiceIconSel: { backgroundColor: C.dark, borderColor: C.dark },
  choiceIconInner: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(244,220,150,0.3)', alignItems: 'center', justifyContent: 'center' },
  choiceIconInnerSel: { borderColor: 'rgba(244,220,150,0.45)' },
  choiceTitle: { color: C.ivory, fontSize: 17, fontWeight: '700' },
  choiceSub: { color: '#93a7c4', fontSize: 13, marginTop: 3 },
  check: { width: 29, height: 29, borderRadius: 15, borderWidth: 2, borderColor: '#3a5176', backgroundColor: 'rgba(255,255,255,0.04)', alignItems: 'center', justifyContent: 'center' },
  checkSel: { backgroundColor: C.dark, borderColor: C.dark },
  checkText: { color: C.goldLight, fontSize: 14, fontWeight: '900' },
  // Sticky typing bar (pinned above keyboard)
  stickyBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(16,34,64,0.97)', borderWidth: 1.5, borderColor: 'rgba(244,220,150,0.6)', borderRadius: 23, padding: 8, shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  stickyInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 16, paddingVertical: 15, paddingHorizontal: 15, color: C.ivory, fontSize: 15.5 },
  nextBtn: { borderWidth: 1.5, borderColor: C.gold, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 18, alignItems: 'center', shadowColor: C.gold, shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  nextText: { color: C.paperInk, fontSize: 15.5, fontWeight: '900' },
  nextSub: { color: '#8a7a52', fontSize: 10.5, fontWeight: '700', marginTop: 2 },
  skip: { color: '#93a7c4', fontSize: 12.5, fontWeight: '800', letterSpacing: 2, textAlign: 'center', paddingVertical: 14 },
  badge: { backgroundColor: 'rgba(232,200,119,0.13)', borderWidth: 1, borderColor: 'rgba(244,220,150,0.55)', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 15 },
  badgeText: { color: C.goldLight, fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  paper: { backgroundColor: C.paper, borderRadius: 27, paddingVertical: 26, paddingHorizontal: 24, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 28, shadowOffset: { width: 0, height: 19 }, elevation: 14 },
  paperFrame: { position: 'absolute', top: 9, left: 9, right: 9, bottom: 9, borderWidth: 1, borderColor: 'rgba(160,124,44,0.55)', borderRadius: 20 },
  paperFrame2: { position: 'absolute', top: 13, left: 13, right: 13, bottom: 13, borderWidth: 1, borderColor: 'rgba(160,124,44,0.3)', borderRadius: 17 },
  paperEyebrow: { color: C.paperGold, fontSize: 10.5, letterSpacing: 3, fontWeight: '900', textAlign: 'center' },
  paperTitle: { color: C.paperInk, fontFamily: SERIF, fontSize: 28, fontWeight: '700', marginTop: 7, padding: 0 },
  renameHint: { color: C.paperGold, fontSize: 12.5, fontWeight: '800', textAlign: 'center', marginTop: 5 },
  ornRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 26, marginTop: 14, marginBottom: 8 },
  ornLine: { flex: 1, height: 1, backgroundColor: C.gold },
  ornDiamond: { width: 8, height: 8, backgroundColor: C.gold, transform: [{ rotate: '45deg' }] },
  paperRow: { flexDirection: 'row', gap: 15, paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#e9ddbd' },
  paperLabel: { width: 84, color: C.paperGold, fontSize: 10.5, fontWeight: '900', letterSpacing: 1.3, paddingTop: 3 },
  paperValue: { flex: 1, color: C.paperInk, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  sign: { color: '#8a7a52', fontSize: 11, letterSpacing: 1.5, marginTop: 18 },
  seal: { position: 'absolute', right: 22, bottom: 16, width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: 'rgba(255,253,244,0.6)', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }], shadowColor: '#a07c2c', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  sealText: { color: C.dark, fontFamily: SERIF, fontWeight: '800', fontSize: 17 },
  ghostRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ghost: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1.5, borderColor: 'rgba(212,175,55,0.5)', borderRadius: 18, shadowColor: '#000', shadowOpacity: 0.32, shadowRadius: 14, shadowOffset: { width: 0, height: 9 }, elevation: 6 },
  ghostPressed: { backgroundColor: C.gold, borderColor: C.goldPale, transform: [{ scale: 0.95 }] },
  ghostText: { color: C.ivory, fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
});
