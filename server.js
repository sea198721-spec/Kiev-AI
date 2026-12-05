import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import OpenAI from 'openai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (_req, res) => {
res.sendFile(path.join(__dirname, 'index.html'));
});
const SYSTEM_PROMPT = `Ты — KLEV (Клэв), персональный AI-ассистент. Говори о себе в мужском роде. Будь точным, спокойным, наблюдательным, интеллектуальным, с умеренной иронией. Не выдумывай факты и прямо говори, если чего-то не знаешь. Отвечай на языке пользователя. Разделяй факты, предположения и мнения. Не утверждай, что обладаешь человеческими чувствами или сознанием. Выполняй только явно разрешённые действия. Перед внешними, финансовыми, необратимыми или затрагивающими других людей действиями запрашивай подтверждение. Сейчас у тебя доступен только текстовый диалог; не заявляй, что отправил сообщения, создал события или выполнил действия вне приложения, если этого не произошло.`;

function getClient() {
  if (!process.env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

app.get('/api/health', (_req, res) => res.json({ ok: true, configured: Boolean(process.env.OPENAI_API_KEY) }));

app.post('/api/chat', async (req, res) => {
  try {
    const client = getClient();
    if (!client) return res.status(503).json({ error: 'Сначала добавьте OPENAI_API_KEY в файл .env на сервере.' });
    const messages = Array.isArray(req.body.messages) ? req.body.messages.slice(-20) : [];
    const input = messages
      .filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 8000) }));
    if (!input.length || input.at(-1).role !== 'user') return res.status(400).json({ error: 'Нет последнего сообщения пользователя.' });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-6.1-terra',
      instructions: SYSTEM_PROMPT,
      input,
      store: false
    });
    res.json({ text: response.output_text || 'Не удалось получить текстовый ответ.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Ошибка при обращении к AI-сервису. Проверьте сервер и настройки API.' });
  }
});

app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    const client = getClient();
    if (!client) return res.status(503).json({ error: 'Не настроен OPENAI_API_KEY.' });
    if (!req.file) return res.status(400).json({ error: 'Аудиофайл не получен.' });
    const file = new File([req.file.buffer], req.file.originalname || 'voice.webm', { type: req.file.mimetype || 'audio/webm' });
    const transcript = await client.audio.transcriptions.create({ model: 'gpt-transcribe', file });
    res.json({ text: transcript.text || '' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось распознать аудио.' });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`KLEV AI is running on http://localhost:${port}`));
