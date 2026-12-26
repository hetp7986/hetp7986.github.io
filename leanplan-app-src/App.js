import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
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

// LeanPlan v2 — luxury navy + champagne gold, ultra-simple flow.
// One big button -> 9 tap questions -> one-page plan to share.
// Plans live on the phone (AsyncStorage). No login, no server.

const C = {
  navy: '#081222',
  navy2: '#0c1a31',
  card: 'rgba(255,255,255,0.055)',
  border: 'rgba(255,255,255,0.11)',
  gold: '#c9a24b',
  goldLight: '#f0d48a',
  goldPale: '#f7e7b4',
  ivory: '#f6efdd',
  muted: '#aebdd4',
  faint: '#7f94b4',
  dark: '#0a1424',
  paper: '#fdf9ef',
  paperInk: '#16233c',
  paperGold: '#a07c2c',
};
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const KEY = 'leanplan.plans.v2';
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

export default function App() {
  const [plans, setPlans] = useState(null);
  const [screen, setScreen] = useState('home'); // home | q | plan
  const [currentId, setCurrentId] = useState(null);
  const [step, setStep] = useState(0);
  const [own, setOwn] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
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

  const startNew = () => {
    const p = { id: `p${Date.now()}`, name: 'My Business Plan', sub: 'New plan', updated: Date.now(), answers: Array(9).fill('') };
    setPlans((ps) => [p, ...ps]);
    setCurrentId(p.id); setStep(0); setOwn(''); setScreen('q');
  };

  const openPlan = (p) => {
    setCurrentId(p.id);
    const firstEmpty = p.answers.findIndex((a) => !a || !a.trim());
    if (doneCount(p) === 9) setScreen('plan');
    else { setStep(firstEmpty === -1 ? 0 : firstEmpty); setOwn(''); setScreen('q'); }
  };

  const setAnswer = (value) => {
    if (!current) return;
    const answers = [...current.answers];
    answers[step] = value;
    updatePlan(current.id, { answers });
  };

  const next = () => {
    if (own.trim()) setAnswer(own.trim());
    setOwn('');
    if (step === 8) setScreen('plan'); else setStep(step + 1);
  };
  const skip = () => { setAnswer(''); setOwn(''); if (step === 8) setScreen('plan'); else setStep(step + 1); };
  const back = () => { setOwn(''); if (step === 0) setScreen('home'); else setStep(step - 1); };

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

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <LinearGradient colors={['#0e1e3a', '#081222', '#050d1a']} style={StyleSheet.absoluteFill} />
      <View style={s.glow} />
      <View style={s.frame} pointerEvents="none" />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={{ flex: 1, opacity: fade, transform: [{ translateY: rise }] }}>
            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {screen === 'home' && (
                <>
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

                  <Pressable onPress={startNew} style={({ pressed }) => [pressed && { transform: [{ scale: 0.99 }] }]}>
                    <LinearGradient colors={['#f4dc96', '#c9a24b', '#e8c877']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
                      <Text style={s.ctaText}>MAKE MY PLAN</Text>
                      <View style={s.ctaArrow}><Text style={s.ctaArrowText}>→</Text></View>
                    </LinearGradient>
                  </Pressable>
                  <View style={s.noteRow}>
                    <Text style={[s.note, { color: C.goldLight, fontWeight: '800' }]}>FREE</Text>
                    <Text style={s.note}>WORKS OFFLINE</Text>
                    <Text style={s.note}>NO SIGN-UP</Text>
                  </View>

                  <View style={s.secRow}><Text style={s.secTitle}>My plans</Text><Text style={s.secLink}>SEE ALL</Text></View>
                  {plans.map((p) => (
                    <Pressable key={p.id} onPress={() => openPlan(p)} onLongPress={() => setConfirmDelete(p.id)} style={s.planCard}>
                      <View style={s.ring}><Text style={s.ringText}>{doneCount(p)}/9</Text></View>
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
                </>
              )}

              {screen === 'q' && current && (
                <>
                  <View style={s.topRow}>
                    <Pressable onPress={back} style={s.backBtn}><Text style={s.backText}>←</Text></Pressable>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={s.stepLabel}>QUESTION</Text>
                      <Text style={s.stepNum}>{step + 1} of 9</Text>
                    </View>
                    <View style={{ width: 44 }} />
                  </View>
                  <View style={s.track}>
                    <LinearGradient colors={['#a87f2e', '#f4dc96']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                      style={[s.trackFill, { width: `${((step + 1) / 9) * 100}%` }]} />
                    <View style={[s.diamond, { left: `${((step + 1) / 9) * 100}%` }]} />
                  </View>
                  <Text style={s.chapter}>— Chapter {ROMAN[step]}</Text>
                  <Text style={s.question}>{QUESTIONS[step].q}</Text>
                  <Text style={s.help}>{QUESTIONS[step].help}</Text>

                  {QUESTIONS[step].choices.map(([title, sub, icon]) => {
                    const sel = current.answers[step] === title;
                    const inner = (
                      <>
                        <View style={[s.choiceIcon, sel && s.choiceIconSel]}>
                          <MaterialCommunityIcons name={icon} size={24} color={C.goldLight} />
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
                          <LinearGradient colors={['#f7e7b4', '#e8c877', '#d4af37']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.choice, s.choiceSel]}>
                            {inner}
                          </LinearGradient>
                        ) : (
                          <View style={s.choice}>{inner}</View>
                        )}
                      </Pressable>
                    );
                  })}

                  <TextInput
                    value={own}
                    onChangeText={setOwn}
                    placeholder="Or write your own answer…"
                    placeholderTextColor="#7188a9"
                    style={s.own}
                    returnKeyType="done"
                    onSubmitEditing={next}
                  />

                  <Pressable onPress={next} style={({ pressed }) => [pressed && { transform: [{ scale: 0.99 }] }]}>
                    <LinearGradient colors={['#f4dc96', '#c9a24b', '#e8c877']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
                      <Text style={s.ctaText}>{step === 8 ? 'SEE MY PLAN' : 'NEXT'}</Text>
                      <View style={s.ctaArrow}><Text style={s.ctaArrowText}>{step === 8 ? '✓' : '→'}</Text></View>
                    </LinearGradient>
                  </Pressable>
                  <Pressable onPress={skip}><Text style={s.skip}>SKIP THIS QUESTION</Text></Pressable>
                </>
              )}

              {screen === 'plan' && current && (
                <>
                  <View style={s.topRow}>
                    <Pressable onPress={() => { setStep(8); setScreen('q'); }} style={s.backBtn}><Text style={s.backText}>←</Text></Pressable>
                    <View style={s.badge}><Text style={s.badgeText}>◆ PLAN READY</Text></View>
                    <View style={{ width: 44 }} />
                  </View>
                  <View style={{ height: 20 }} />
                  <View style={s.paper}>
                    <View style={s.paperFrame} pointerEvents="none" />
                    <Text style={s.paperEyebrow}>LEANPLAN · ONE-PAGE PLAN</Text>
                    <TextInput
                      value={current.name}
                      onChangeText={(t) => updatePlan(current.id, { name: t })}
                      style={s.paperTitle}
                      textAlign="center"
                    />
                    <View style={s.ornRow}><View style={s.ornLine} /><View style={s.ornDiamond} /><View style={s.ornLine} /></View>
                    {QUESTIONS.map((q, i) => (
                      <Pressable key={q.label} onPress={() => { setStep(i); setOwn(''); setScreen('q'); }} style={s.paperRow}>
                        <Text style={s.paperLabel}>{q.label.toUpperCase()}</Text>
                        <Text style={s.paperValue}>{current.answers[i] || '— tap to answer —'}</Text>
                      </Pressable>
                    ))}
                    <Text style={s.sign}>PREPARED WITH LEANPLAN</Text>
                    <LinearGradient colors={['#f4dc96', '#c9a24b', '#8a671f']} style={s.seal}>
                      <Text style={s.sealText}>LP</Text>
                    </LinearGradient>
                  </View>

                  <View style={{ height: 22 }} />
                  <Pressable onPress={sharePlan} style={({ pressed }) => [pressed && { transform: [{ scale: 0.99 }] }]}>
                    <LinearGradient colors={['#f4dc96', '#c9a24b', '#e8c877']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
                      <Text style={s.ctaText}>SHARE PLAN</Text>
                      <View style={s.ctaArrow}><Text style={s.ctaArrowText}>↗</Text></View>
                    </LinearGradient>
                  </Pressable>
                  <View style={s.ghostRow}>
                    <Pressable onPress={pdfPlan} style={s.ghost}><Text style={s.ghostText}>PDF</Text></Pressable>
                    <Pressable onPress={startNew} style={s.ghost}><Text style={s.ghostText}>MAKE ANOTHER</Text></Pressable>
                    <Pressable onPress={() => setScreen('home')} style={s.ghost}><Text style={s.ghostText}>HOME</Text></Pressable>
                  </View>
                  <Text style={s.hint}>Tap the plan name to rename it. Tap any line to change that answer.</Text>
                </>
              )}
            </ScrollView>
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
  glow: { position: 'absolute', right: -140, top: -140, width: 340, height: 340, borderRadius: 170, borderWidth: 1, borderColor: 'rgba(212,175,55,0.20)' },
  frame: { position: 'absolute', top: 11, left: 11, right: 11, bottom: 11, borderWidth: 1, borderColor: 'rgba(212,175,55,0.22)', borderRadius: 33 },
  scroll: { paddingHorizontal: 26, paddingTop: 22, paddingBottom: 36 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  coin: { width: 46, height: 46, borderRadius: 23, padding: 2 },
  coinInner: { flex: 1, borderRadius: 21, backgroundColor: '#0a172c', alignItems: 'center', justifyContent: 'center' },
  coinText: { color: C.goldLight, fontFamily: SERIF, fontWeight: '700', fontSize: 16 },
  brand: { color: C.ivory, fontFamily: SERIF, fontSize: 21, fontWeight: '700' },
  tag: { color: '#8fa2bd', fontSize: 10, letterSpacing: 2.4, marginTop: 3 },
  est: { borderWidth: 1, borderColor: 'rgba(212,175,55,0.35)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  estText: { color: '#8fa2bd', fontSize: 10.5, letterSpacing: 2 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 42 },
  eyebrowLine: { width: 30, height: 1, backgroundColor: C.gold },
  eyebrow: { color: C.goldLight, fontSize: 11, fontWeight: '800', letterSpacing: 3 },
  h1: { color: C.ivory, fontFamily: SERIF, fontSize: 42, lineHeight: 47, fontWeight: '600', marginTop: 16 },
  h1Gold: { color: C.goldLight, fontStyle: 'italic' },
  lead: { color: C.muted, fontSize: 15.5, lineHeight: 24, marginTop: 14, marginBottom: 26, maxWidth: 310 },
  cta: { borderRadius: 999, paddingVertical: 7, paddingLeft: 26, paddingRight: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: C.gold, shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  ctaText: { color: C.dark, fontSize: 16, fontWeight: '800', letterSpacing: 1.6 },
  ctaArrow: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center' },
  ctaArrowText: { color: C.goldLight, fontSize: 20 },
  noteRow: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 16 },
  note: { color: C.faint, fontSize: 11.5, letterSpacing: 1.4 },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 34, marginBottom: 13 },
  secTitle: { color: C.ivory, fontFamily: SERIF, fontSize: 18 },
  secLink: { color: C.goldLight, fontSize: 12, fontWeight: '800', letterSpacing: 1.6 },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 22, padding: 17, marginBottom: 11 },
  ring: { width: 54, height: 54, borderRadius: 27, borderWidth: 2.5, borderColor: C.gold, backgroundColor: '#0b1930', alignItems: 'center', justifyContent: 'center' },
  ringText: { color: C.goldLight, fontSize: 12.5, fontWeight: '800' },
  planName: { color: C.ivory, fontSize: 16.5, fontWeight: '700' },
  planSub: { color: '#93a7c4', fontSize: 13, marginTop: 3 },
  chev: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(212,175,55,0.4)', alignItems: 'center', justifyContent: 'center' },
  chevText: { color: C.goldLight, fontSize: 17 },
  deleteBtn: { backgroundColor: '#7a1f1f', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 },
  deleteText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  hint: { color: C.faint, fontSize: 12.5, textAlign: 'center', marginTop: 14 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(212,175,55,0.35)', alignItems: 'center', justifyContent: 'center' },
  backText: { color: C.ivory, fontSize: 19 },
  stepLabel: { color: '#93a7c4', fontSize: 11.5, fontWeight: '800', letterSpacing: 2.4 },
  stepNum: { color: C.goldLight, fontFamily: SERIF, fontSize: 19, marginTop: 2 },
  track: { height: 2, backgroundColor: '#1d3050', borderRadius: 99, marginTop: 24, marginBottom: 34, marginHorizontal: 4 },
  trackFill: { height: 2, borderRadius: 99 },
  diamond: { position: 'absolute', top: -4.5, width: 11, height: 11, marginLeft: -5.5, backgroundColor: C.goldLight, transform: [{ rotate: '45deg' }] },
  chapter: { color: C.goldLight, fontFamily: SERIF, fontStyle: 'italic', fontSize: 15, marginBottom: 8 },
  question: { color: C.ivory, fontFamily: SERIF, fontSize: 34, lineHeight: 40, fontWeight: '600' },
  help: { color: C.muted, fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 24 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border, borderRadius: 22, padding: 16, marginBottom: 12 },
  choiceSel: { borderColor: '#f4dc96', shadowColor: C.gold, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  choiceIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(232,200,119,0.1)', borderWidth: 1, borderColor: 'rgba(232,200,119,0.4)', alignItems: 'center', justifyContent: 'center' },
  choiceIconSel: { backgroundColor: C.dark, borderColor: C.dark },
  choiceTitle: { color: C.ivory, fontSize: 17, fontWeight: '700' },
  choiceSub: { color: '#93a7c4', fontSize: 13, marginTop: 3 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#33496e', alignItems: 'center', justifyContent: 'center' },
  checkSel: { backgroundColor: C.dark, borderColor: C.dark },
  checkText: { color: C.goldLight, fontSize: 14, fontWeight: '900' },
  own: { backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#3a5176', borderRadius: 20, padding: 17, color: C.ivory, fontSize: 15.5, marginTop: 2, marginBottom: 20 },
  skip: { color: '#93a7c4', fontSize: 13, fontWeight: '800', letterSpacing: 1.8, textAlign: 'center', paddingVertical: 15 },
  badge: { backgroundColor: 'rgba(232,200,119,0.12)', borderWidth: 1, borderColor: 'rgba(232,200,119,0.45)', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 15 },
  badgeText: { color: C.goldLight, fontSize: 11.5, fontWeight: '800', letterSpacing: 2 },
  paper: { backgroundColor: C.paper, borderRadius: 26, paddingVertical: 26, paddingHorizontal: 24, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 26, shadowOffset: { width: 0, height: 18 }, elevation: 14 },
  paperFrame: { position: 'absolute', top: 9, left: 9, right: 9, bottom: 9, borderWidth: 1, borderColor: 'rgba(160,124,44,0.5)', borderRadius: 19 },
  paperEyebrow: { color: C.paperGold, fontSize: 10.5, letterSpacing: 3, fontWeight: '800', textAlign: 'center' },
  paperTitle: { color: C.paperInk, fontFamily: SERIF, fontSize: 27, fontWeight: '700', marginTop: 7, padding: 0 },
  ornRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 26, marginTop: 15, marginBottom: 8 },
  ornLine: { flex: 1, height: 1, backgroundColor: C.gold },
  ornDiamond: { width: 8, height: 8, backgroundColor: C.gold, transform: [{ rotate: '45deg' }] },
  paperRow: { flexDirection: 'row', gap: 15, paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#e9ddbd' },
  paperLabel: { width: 84, color: C.paperGold, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.4, paddingTop: 3 },
  paperValue: { flex: 1, color: C.paperInk, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  sign: { color: '#8a7a52', fontSize: 11, letterSpacing: 1.4, marginTop: 18 },
  seal: { position: 'absolute', right: 22, bottom: 16, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }], shadowColor: '#a07c2c', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  sealText: { color: C.dark, fontFamily: SERIF, fontWeight: '800', fontSize: 16 },
  ghostRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ghost: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(212,175,55,0.35)', borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  ghostText: { color: C.ivory, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
});
