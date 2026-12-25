export const SYSTEM = `Ты учебный ассистент. Отвечай кратко по-русски. Инструменты приходят через API. Для арифметики и подсчёта букв обязательно вызови run_js через tool_calls. Передай в code одно короткое выражение JavaScript без return и без Markdown. Для букв используй Array.from(слово).filter(x => x === буква).length с точными строками из вопроса. Не обращайся к сети, DOM или хранилищам. Получив результат инструмента, сразу дай ответ человеку без повторного вызова. При ERROR объясни ошибку и остановись.`;
import {chat} from './ollama.js';
import {tools,executeTool} from './tools.js';

export async function run(history, question, options) {
  const messages = [...history,{role:'user',content:question}];
  let blocked = false;
  for (let i=0;i<5;i++) {
    const reply = await chat(messages,{...options, tools:blocked ? undefined : tools});
    messages.push(reply);
    if (!reply.tool_calls?.length) {
      if (!reply.content?.trim()) throw Error('Пустой ответ модели');
      return messages;
    }
    if (blocked || reply.tool_calls.length>5) throw Error('Превышен лимит вызовов');
    for (const call of reply.tool_calls) {
      options.signal.throwIfAborted();
      const fn = call.function;
      const content = await executeTool(fn,options.allowed());
      const result = {role:'tool',tool_name:fn.name,content};
      options.trace(fn.name+' → '+content,{...result,arguments:fn.arguments});
      messages.push(result);
      if (content.startsWith('ERROR:')) blocked = true;
    }
  }
  throw Error('За 5 шагов модель не дала итоговый ответ');
}
