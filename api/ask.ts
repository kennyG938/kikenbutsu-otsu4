declare const process: { env: Record<string, string | undefined> };

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AskRequestBody {
  guideTitle?: string;
  subjectName?: string;
  guideContext?: string;
  question?: string;
  history?: ChatMessage[];
}

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
  error?: {
    message?: string;
  };
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'サーバーに GEMINI_API_KEY が設定されていません。Vercel の Environment Variables に設定して再デプロイしてください。',
      },
      503
    );
  }

  let body: AskRequestBody;
  try {
    body = (await request.json()) as AskRequestBody;
  } catch {
    return jsonResponse({ error: 'リクエスト形式が正しくありません。' }, 400);
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return jsonResponse({ error: '質問内容を入力してください。' }, 400);
  }
  if (question.length > 1000) {
    return jsonResponse({ error: '質問は1,000文字以内で入力してください。' }, 400);
  }

  const guideTitle = typeof body.guideTitle === 'string' ? body.guideTitle.slice(0, 120) : '';
  const subjectName = typeof body.subjectName === 'string' ? body.subjectName.slice(0, 40) : '';
  const guideContext = typeof body.guideContext === 'string' ? body.guideContext.slice(0, 6000) : '';

  const systemInstructionText = [
    'あなたは「危険物取扱者 乙種第4類（乙4）」試験の専門講師です。',
    '受講者（知識ゼロ〜初学者）がスマホで読んでいる前提で、わかりやすく簡潔に日本語で回答してください。',
    '・法令の数値（指定数量・保安距離・期限等）や化学・物質の性質は正確に回答すること。',
    '・箇条書きや改行を使い、長すぎない読みやすい構成にすること。',
    '・必要であれば語呂合わせや試験でのひっかけポイントも添えること。',
    subjectName || guideTitle ? `\n【現在学習中の単元】${subjectName} / ${guideTitle}` : '',
    guideContext ? `\n【単元テキストの内容】\n${guideContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const safeHistory = Array.isArray(body.history)
    ? body.history
        .filter(
          (m): m is ChatMessage =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .slice(-6)
    : [];

  const contents = [
    ...safeHistory.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content.slice(0, 1500) }],
    })),
    {
      role: 'user',
      parts: [{ text: question }],
    },
  ];

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1024,
        },
      }),
    });

    const data = (await res.json()) as GeminiResponse;

    if (!res.ok) {
      const detail = data?.error?.message || `HTTP ${res.status}`;
      return jsonResponse({ error: `AI応答の取得に失敗しました（${detail}）` }, res.status);
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!answer) {
      return jsonResponse(
        { error: 'AIから有効な回答が返ってきませんでした。言い換えてもう一度お試しください。' },
        502
      );
    }

    return jsonResponse({ answer }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラー';
    return jsonResponse({ error: `通信エラーが発生しました（${message}）` }, 502);
  }
}
