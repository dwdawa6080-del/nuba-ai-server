require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── النماذج المتاحة ───────────────────────────────────────────────
const MODELS = {
  'llama-3.3-70b': {
    name: 'Llama 3.3 70B',
    provider: 'groq',
    description: 'نموذج قوي ومتوازن - الأفضل للعربية',
    free: true
  },
  'llama-3.1-8b': {
    name: 'Llama 3.1 8B',
    provider: 'groq',
    description: 'نموذج سريع وخفيف',
    free: true
  },
  'gemma2-9b-it': {
    name: 'Gemma 2 9B',
    provider: 'groq',
    description: 'نموذج Google المحسّن',
    free: true
  },
  'deepseek-r1-distill-llama-70b': {
    name: 'DeepSeek R1',
    provider: 'groq',
    description: 'نموذج تفكير عميق',
    free: true
  },
  'mixtral-8x7b-32768': {
    name: 'Mixtral 8x7B',
    provider: 'groq',
    description: 'نموذج متعدد الخبراء',
    free: true
  }
};

// ─── Groq API Call ─────────────────────────────────────────────────
async function callGroq(messages, model = 'llama-3.3-70b-versatile') {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY غير موجود في البيئة');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 2048,
      temperature: 0.7
    })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq API Error: ${err}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

// ─── Routes ────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Nuba AI Server يعمل بنجاح ✅',
    models: Object.keys(MODELS).length,
    timestamp: new Date().toISOString()
  });
});

// قائمة النماذج
app.get('/api/models', (req, res) => {
  res.json({ models: MODELS });
});

// Chat API
app.post('/api/chat', async (req, res) => {
  const { message, model, systemPrompt, history } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'الرسالة مطلوبة' });
  }

  const modelId = model || 'llama-3.3-70b-versatile';

  const messages = [];

  // System prompt
  const sysPrompt = systemPrompt || 
    'أنت مساعد ذكاء اصطناعي من Nuba AI. تتحدث العربية بطلاقة وتساعد المستخدمين بأفضل شكل ممكن. كن مفيداً ودقيقاً ومختصراً.';
  
  messages.push({ role: 'system', content: sysPrompt });

  // تاريخ المحادثة
  if (history && Array.isArray(history)) {
    messages.push(...history.slice(-10)); // آخر 10 رسائل فقط
  }

  messages.push({ role: 'user', content: message });

  try {
    const reply = await callGroq(messages, modelId);
    res.json({
      reply,
      model: modelId,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Chat error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ترجمة
app.post('/api/translate', async (req, res) => {
  const { text, from, to } = req.body;
  if (!text) return res.status(400).json({ error: 'النص مطلوب' });

  const fromLang = from || 'auto';
  const toLang = to || 'Arabic';

  const messages = [
    {
      role: 'system',
      content: `أنت مترجم محترف. ترجم النص المعطى إلى ${toLang}. أرجع الترجمة فقط بدون أي تعليق.`
    },
    { role: 'user', content: text }
  ];

  try {
    const translation = await callGroq(messages);
    res.json({ translation, from: fromLang, to: toLang });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تلخيص
app.post('/api/summarize', async (req, res) => {
  const { text, language } = req.body;
  if (!text) return res.status(400).json({ error: 'النص مطلوب' });

  const lang = language || 'Arabic';
  const messages = [
    {
      role: 'system',
      content: `لخّص النص التالي بشكل مختصر وواضح باللغة ${lang}. اذكر النقاط الرئيسية فقط.`
    },
    { role: 'user', content: text }
  ];

  try {
    const summary = await callGroq(messages);
    res.json({ summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تحليل النص
app.post('/api/analyze', async (req, res) => {
  const { text, type } = req.body;
  if (!text) return res.status(400).json({ error: 'النص مطلوب' });

  const analysisType = type || 'general';
  const prompts = {
    sentiment: 'حلّل مشاعر هذا النص (إيجابي/سلبي/محايد) واشرح السبب باختصار.',
    keywords: 'استخرج الكلمات المفتاحية الرئيسية من هذا النص كقائمة.',
    general: 'حلّل هذا النص وأعطِ ملاحظات مفيدة عنه.'
  };

  const messages = [
    { role: 'system', content: prompts[analysisType] || prompts.general },
    { role: 'user', content: text }
  ];

  try {
    const analysis = await callGroq(messages);
    res.json({ analysis, type: analysisType });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhook عام لـ n8n
app.post('/api/webhook', async (req, res) => {
  const { prompt, model, data } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt مطلوب' });

  const messages = [
    { role: 'system', content: 'أنت مساعد أتمتة من Nuba AI. نفّذ المطلوب بدقة وأرجع النتيجة.' },
    { role: 'user', content: data ? `البيانات: ${JSON.stringify(data)}\n\nالمطلوب: ${prompt}` : prompt }
  ];

  try {
    const result = await callGroq(messages, model || 'llama-3.3-70b-versatile');
    res.json({ result, success: true });
  } catch (error) {
    res.status(500).json({ error: error.message, success: false });
  }
});

// الصفحة الرئيسية
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Nuba AI Server يعمل على port ${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api/health`);
  console.log(`🌐 Dashboard: http://localhost:${PORT}\n`);
});
