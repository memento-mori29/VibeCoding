import {BASE,MODEL} from './ollama.js';
import {SYSTEM,run} from './agent-loop.js';
const $ = id=>document.getElementById(id);
const input=$('prompt'), model=$('model'), log=$('log'), messages=$('messages');
let history,controller,step;
function say(text,kind=''){
  const item=document.createElement('article');
  item.textContent=text;
  item.className=kind;
  messages.append(item);
  messages.scrollTop=messages.scrollHeight;
}
function trace(title,data){
  if(!step)log.replaceChildren();
  if(data.role==='tool')title=data.tool_name+'  ·  '+(data.arguments?.code||'').slice(0,100)+' → '+data.content.slice(0,90);
  const row=document.createElement('details'),head=document.createElement('summary');
  const num=document.createElement('b'),body=document.createElement('pre');
  num.textContent=String(++step).padStart(2,'0');
  head.append(num,title);
  body.textContent=JSON.stringify(data,null,2);
  row.append(head,body);
  log.append(row);
  log.scrollTop=log.scrollHeight;
}
const hint=log.firstElementChild;
function reset(){
  history=[{role:'system',content:SYSTEM}];
  messages.replaceChildren();
  say('Задай вопрос или выбери пример, чтобы увидеть работу агента.');
  input.value='';
  step=0;
  $('verdict').textContent='Ожидаю вопрос';
  log.replaceChildren(hint.cloneNode(true));
}

function controls(busy){
  for(const name of ['model','refresh','reset','math','letters'])$(name).disabled=busy;
  $('send').disabled=!model.value;
}

async function refresh(){
  controls(true);
  $('status').textContent='Подключение…';
  const previous=model.value;
  model.replaceChildren();
  try{
    const res=await fetch(BASE+'tags',{signal:AbortSignal.timeout(6000)});
    if(!res.ok)throw Error();
    const names=(await res.json()).models.map(m=>m.name);
    if(!names.length){
      $('status').textContent='Нет моделей · ollama pull '+MODEL;
      return;
    }
    model.replaceChildren(...names.map(name=>new Option(name,name)));
    model.value=[previous,MODEL,...names.filter(n=>n.startsWith('qwen3')),names[0]].find(n=>names.includes(n));
    if(previous!==model.value)reset();
    $('status').textContent='● Ollama подключена';
  }catch{
    $('status').textContent='Запусти Ollama и нажми ↻';
  }finally{
    controls(false);
    $('math').disabled=$('letters').disabled=!model.value;
  }
}

async function submit(){
  if(controller){controller.abort();return}
  const question=input.value.trim();
  if(!question||!model.value)return;
  controller=new AbortController();
  controls(true);
  $('send').textContent='Остановить';
  $('verdict').textContent='Выполняю…';
  say(question,'user');
  input.value='';
  step=0;
  log.replaceChildren();
  try{
    const start=history.length;
    history=await run(history,question,{
      model:model.value,signal:controller.signal,trace,allowed:()=>$('allowTools').checked
    });
    const results=history.slice(start).filter(m=>m.role==='tool');
    $('verdict').textContent=!results.length?'Ответ без вызова инструмента':
      results.some(m=>m.content.startsWith('ERROR:'))?'Вызов отклонён или завершился ошибкой':'Цикл завершён';
    say(history.at(-1).content);
  }catch(e){
    $('verdict').textContent='Цикл не завершён';
    say(controller.signal.aborted?'Запрос остановлен':e.message==='Failed to fetch'?'Проверь подключение к Ollama.':e.message,'error');
    if(!input.value)input.value=question;
  }finally{
    controller=null;
    controls(false);
    $('send').textContent='Отправить ↑';
  }
}
$('math').onclick=()=>{input.value='Сколько будет 17*19? Вычисли через run_js.';submit()};
$('letters').onclick=()=>{input.value='Сколько раз буква «с» встречается в слове «миссисипи»? Считай через run_js.';submit()};
$('reset').onclick=reset;
$('refresh').onclick=refresh;
$('send').onclick=submit;
input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
    e.preventDefault();
    if(!controller)submit();
  }
};
model.onchange=reset;
reset();
refresh();
