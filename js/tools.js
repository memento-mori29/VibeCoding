export const tools = [{type:'function', function:{
  name:'run_js', description:'Evaluate one JavaScript expression for math or letter counting.',
  parameters:{type:'object', properties:{code:{type:'string', description:'Expression only, without return'}}, required:['code']}
}}];

export async function executeTool(fn, allowed) {
  if (!allowed) return 'ERROR: tool execution denied by user';
  if (fn.name !== 'run_js') return 'ERROR: unknown tool';
  const code = fn.arguments?.code;
  if (typeof code !== 'string' || !code.trim() || code.length > 1500) return 'ERROR: invalid code';
  // Isolate generated code from the chat and terminate long computations.
  return new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.sandbox = 'allow-scripts';
    function finish(value) {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
      resolve(value);
    }
    function receive(event) {
      if (event.source === frame.contentWindow && typeof event.data === 'string')
        finish(event.data.slice(0,2000));
    }
    const timer = setTimeout(()=>finish('ERROR: timeout'),3000);
    window.addEventListener('message', receive);
    frame.onload = ()=>frame.contentWindow.postMessage(code,'*');
    frame.src = 'sandbox.html';
    document.body.append(frame);
  });
}
