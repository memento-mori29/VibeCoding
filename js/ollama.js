export const BASE = 'http://127.0.0.1:11434/api/';
export const MODEL = 'qwen3:4b';

export async function chat(messages, {model, tools, signal, trace}) {
  const body = {model, messages, stream:false, options:{temperature:0}};
  if (tools) body.tools = tools;
  if(model.startsWith('qwen3:'))body.think=false;
  trace('Запрос к Ollama', body);
  const response = await fetch(BASE+'chat', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body), signal
  });
  const data = await response.json();
  if (!response.ok || !data.message) throw Error(data.error || 'Нет сообщения Ollama');
  trace(data.message.tool_calls?.length ? 'Намерение модели' : 'Ответ модели', data.message);
  return data.message;
}
