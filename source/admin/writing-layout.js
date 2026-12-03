/* A document-first layout; field values remain owned by the editor. */
(() => {
  try {
    if (!localStorage.getItem('notebook-document-layout-v2')) {
      localStorage.setItem('cms.preview-visible', 'false');
      localStorage.setItem('cms.notes-visible', 'false');
      localStorage.setItem('notebook-document-layout-v2', 'true');
    }
  } catch {}
  const tools = document.createElement('nav');
  tools.className = 'writing-tools';
  tools.setAttribute('aria-label', '写作布局');
  tools.hidden = true;
  tools.innerHTML = '<div class="writing-brand"><strong>学习札记</strong><span class="writing-workflow-help">保存草稿 → 发布</span></div><div class="writing-view-actions"><button type="button" class="writing-center-button" aria-label="居中对齐" title="居中对齐，再次点击恢复左对齐" aria-pressed="false">居中</button><a href="../" target="_blank" rel="noopener">返回博客 ↗</a><button type="button" class="writing-focus-button" aria-pressed="false">专注写作</button><button type="button" class="writing-info-button" aria-expanded="false">文章属性</button></div>';
  document.body.append(tools);
  const centerButton=tools.querySelector('.writing-center-button');
  function updateAlignment() {
    const rich=Boolean(document.querySelector('.writing-body [data-slate-editor=true]'));
    const state=window.notebookAlignment?.state()||{};
    centerButton.disabled=!rich||!state.enabled;
    centerButton.setAttribute('aria-pressed',String(rich&&!!state.centered));
  }
  centerButton.onmousedown=event=>event.preventDefault();
  centerButton.onclick=()=>{window.notebookAlignment?.toggle();updateAlignment();};
  window.addEventListener('notebook-alignment-change',updateAlignment);
  const button = tools.querySelector('.writing-info-button');
  const focusButton=tools.querySelector('.writing-focus-button');
  const footer=document.createElement('div');footer.className='writing-statusbar';footer.hidden=true;
  footer.innerHTML='<span class="writing-count">正文</span><span>黑体 · Ctrl + V 粘贴图片 · 支持 LaTeX</span>';
  document.body.append(footer);
  let currentBody=null,counterTimer=0;
  function countText() {
    const edit=currentBody?.querySelector('[contenteditable="true"]');
    const raw=currentBody?.querySelector('textarea');
    const text=edit?.textContent || raw?.value || '';
    footer.querySelector('.writing-count').textContent='正文 '+text.replace(/\s/g,'').length.toLocaleString()+' 字符';
  }
  document.addEventListener('input',event=>{
    if(!currentBody?.contains(event.target))return;
    clearTimeout(counterTimer);counterTimer=setTimeout(countText,250);
  });
  function setFocus(value) {
    document.body.classList.toggle('writing-focus',value);
    focusButton.setAttribute('aria-pressed',String(value));
    focusButton.textContent=value?'退出专注':'专注写作';
    if(value) {
      setExpanded(false);
      const preview=document.getElementById('preview-pane');
      if(preview && preview.getBoundingClientRect().width>0)document.querySelector('button[title="打开/关闭预览"]')?.click();
    }
  }
  focusButton.onclick=()=>setFocus(!document.body.classList.contains('writing-focus'));
  let expanded = false, route = location.hash, pending = false;
  function setExpanded(value) {
    if (expanded === value) return;
    expanded = value;
    if(value)setFocus(false);
    document.body.classList.toggle('writing-info-open', value);
    button.setAttribute('aria-expanded', String(value));
    button.textContent = value ? '收起属性' : '文章属性';
  }
  button.onclick = () => {
    setExpanded(!expanded);
    if (expanded) document.querySelector('.writing-metadata')?.scrollIntoView({ block: 'nearest' });
  };
  function update() {
    pending = false;
    if (route !== location.hash) { route = location.hash; setExpanded(false); setFocus(false); }
    const root = document.getElementById('nc-root');
    const bodyLabel = root?.querySelector('label[for^="body-field-"]');
    const bodyField = bodyLabel?.closest('[class*="ControlContainer"]');
    const active = Boolean(bodyField);
    document.body.classList.toggle('writing-document', active);
    tools.hidden = !active;footer.hidden=!active;
    if(!active)setFocus(false);
    if (!active) return;
    bodyField.classList.add('writing-body');
    updateAlignment();
    const fields = bodyField.parentElement;
    fields.classList.add('writing-fields');
    if(currentBody!==bodyField){currentBody=bodyField;countText();}
    for (const label of fields.querySelectorAll('label[for]')) {
      const field = label.closest('[class*="ControlContainer"]');
      if (!field || field.parentElement !== fields) continue;
      const id = label.htmlFor;
      field.classList.toggle('writing-title', id.startsWith('title-field-'));
      const metadata = /^(date|updated|categories|tags)-field-/.test(id);
      field.classList.toggle('writing-metadata', metadata);
      if(metadata)field.style.setProperty('--info-row',String(['date','updated','categories','tags'].findIndex(name=>id.startsWith(name+'-field-'))+2));
      // Reveal invalid metadata on save so collapsed fields never hide errors.
      if (metadata && field.querySelector('[class*="ControlErrorsList"] li')) setExpanded(true);
    }
  }
  new MutationObserver(records => {
    if(window.notebookPerformance?.isContentMutationOnly(records))return;
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }).observe(document.getElementById('nc-root') || document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', update);
  update();
})();
