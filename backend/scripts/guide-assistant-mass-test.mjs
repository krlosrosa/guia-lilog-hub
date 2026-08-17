import '../scripts/load-env.mjs';

const BASE = process.env.API_BASE ?? 'http://127.0.0.1:3002/api';
const CITY = process.env.MASS_TEST_CITY ?? 'bauru';
const EMAIL = process.env.SUPER_ADMIN_EMAIL;
const PASSWORD = process.env.SUPER_ADMIN_PASSWORD;
const COUNT = Number(process.env.MASS_TEST_COUNT ?? 50);
const DELAY_MS = Number(process.env.MASS_TEST_DELAY_MS ?? 3200);

const QUESTIONS = [
  'Boa tarde!',
  'Oi, tudo bem?',
  'padarias',
  'tem restaurante em bauru?',
  'salão de beleza',
  'barbearia perto',
  'farmácia',
  'pizzaria',
  'obrigado!',
  'valeu',
  'vlw, muito obrigado',
  'ta ok obrigado',
  'qual tem a melhor avaliação?',
  'tem algum outro?',
  'me fala mais sobre a opção 1',
  'telefone do primeiro',
  'horário de funcionamento',
  'e uma padaria?',
  'certo, e padoca tem?',
  'quero almoçar',
  'onde comer',
  'hotel',
  'mercado',
  'lanchonete',
  'corte de cabelo',
  'manicure',
  'dentista',
  'academia',
  'pet shop',
  'floricultura',
  'qual a capital da frança?',
  'como está o tempo?',
  'bom dia',
  'boa noite',
  'show, valeu',
  'legal',
  'esse é bom?',
  'qual você recomenda?',
  'me fale mais sobre essa padaria',
  'conta mais detalhes do número 1',
  'tem mais opções?',
  'outro restaurante',
  'padoca',
  'restaurante italiano',
  'sorvete',
  'café',
  'padaria para café da manhã',
  'falei mais sobre essa padaria teste fix',
  'sim, entendi',
  'beleza então',
  'preciso de um salão',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickQuestions(n) {
  const pool = [...QUESTIONS];
  const out = [];
  for (let i = 0; i < n; i += 1) {
    if (pool.length === 0) pool.push(...QUESTIONS);
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

async function login() {
  const res = await fetch(`${BASE}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) {
    throw new Error(`Login failed: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.accessToken;
}

async function ask(token, message, conversationId) {
  const res = await fetch(`${BASE}/v1/admin/guide-assistant/test`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      citySlug: CITY,
      message,
      ...(conversationId ? { conversationId } : {}),
    }),
  });

  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function main() {
  if (!EMAIL || !PASSWORD) {
    throw new Error('SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD required');
  }

  const token = await login();
  const messages = pickQuestions(COUNT);
  const results = [];
  let conversationId;

  console.log(`Mass test: ${COUNT} messages on city=${CITY}\n`);

  for (let i = 0; i < messages.length; i += 1) {
    const message = messages[i];
    const { status, body } = await ask(token, message, conversationId);

    if (status === 200 && body?.conversationId) {
      conversationId = body.conversationId;
    }

    const payload = body?.data ?? body;
    const row = {
      n: i + 1,
      message,
      status,
      intent: payload?.debug?.intent ?? body?.reason ?? 'ERROR',
      usedLlm: payload?.debug?.usedLlm ?? null,
      isFallback: payload?.reply?.isFallback ?? null,
      replyPreview: (payload?.reply?.text ?? JSON.stringify(body)).slice(0, 120),
    };
    results.push(row);

    const flag = status !== 200 ? 'FAIL' : row.isFallback ? 'FALLBACK' : 'OK';
    console.log(
      `[${String(i + 1).padStart(2, '0')}] ${flag} | ${row.intent} | llm=${row.usedLlm} | ${message.slice(0, 40)}`,
    );
    console.log(`     → ${row.replyPreview.replace(/\s+/g, ' ')}\n`);

    if (i < messages.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const ok = results.filter((r) => r.status === 200).length;
  const fallbacks = results.filter((r) => r.isFallback === true).length;
  const llmUsed = results.filter((r) => r.usedLlm === true).length;
  const intents = results.reduce((acc, r) => {
    acc[r.intent] = (acc[r.intent] ?? 0) + 1;
    return acc;
  }, {});

  console.log('--- SUMMARY ---');
  console.log(`OK: ${ok}/${COUNT} | Fallback: ${fallbacks} | LLM used: ${llmUsed}`);
  console.log('Intents:', intents);

  const failures = results.filter((r) => r.status !== 200);
  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`  #${f.n} ${f.message} → ${f.status} ${f.intent}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
