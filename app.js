const messagesEl = document.querySelector('#messages');
const promptEl = document.querySelector('#prompt');
const sendBtn = document.querySelector('#sendBtn');
const micBtn = document.querySelector('#micBtn');
const statusText = document.querySelector('#statusText');
const history = [];

function addMessage(role, text) {
  const item = document.createElement('div');
  item.className = `message ${role}`;
  if (role === 'assistant') {
    const tag = document.createElement('span'); tag.className = 'speaker'; tag.textContent = 'KLEV'; item.append(tag);
  }
  const p = document.createElement('p'); p.textContent = text; item.append(p);
  messagesEl.append(item); messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function sendMessage() {
  const text = promptEl.value.trim();
  if (!text || sendBtn.disabled) return;
  promptEl.value = ''; promptEl.style.height = 'auto';
  history.push({ role: 'user', content: text }); addMessage('user', text);
  sendBtn.disabled = true; statusText.textContent = 'Клэв думает…';
  try {
    const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Ошибка сервера');
    history.push({ role: 'assistant', content: data.text }); addMessage('assistant', data.text);
  } catch (error) { addMessage('assistant', `Не удалось подключиться: ${error.message}`); }
  finally { sendBtn.disabled = false; statusText.textContent = 'Готов к диалогу'; promptEl.focus(); }
}

sendBtn.addEventListener('click', sendMessage);
promptEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
promptEl.addEventListener('input', () => { promptEl.style.height = 'auto'; promptEl.style.height = `${Math.min(promptEl.scrollHeight, 110)}px`; });

// Optional native browser speech recognition. iOS support varies by Safari version.
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  micBtn.addEventListener('click', () => {
    const recognition = new SpeechRecognition(); recognition.lang = 'ru-RU'; recognition.interimResults = false; recognition.maxAlternatives = 1;
    micBtn.disabled = true; statusText.textContent = 'Слушаю…';
    recognition.onresult = e => { promptEl.value = `${promptEl.value} ${e.results[0][0].transcript}`.trim(); promptEl.dispatchEvent(new Event('input')); };
    recognition.onerror = () => { statusText.textContent = 'Не удалось распознать речь'; };
    recognition.onend = () => { micBtn.disabled = false; if (statusText.textContent === 'Слушаю…') statusText.textContent = 'Готов к диалогу'; };
    recognition.start();
  });
} else {
  micBtn.addEventListener('click', () => addMessage('assistant', 'Голосовой ввод пока не поддерживается этим браузером. На следующем этапе подключим серверное распознавание аудио.'));
}

fetch('/api/health').then(r => r.json()).then(data => {
  if (data.configured) { statusText.textContent = 'AI подключён'; document.querySelector('.status').classList.add('ready'); }
  else statusText.textContent = 'Нужен API-ключ';
}).catch(() => { statusText.textContent = 'Сервер недоступен'; });

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
