window.__ModuleLoader__.load({
  id: 'dsh-engine-mode',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const useState = React.useState;
    const useEffect = React.useEffect;
    const useRef = React.useRef;

    const PANEL_ID = 'dsh-engine-mode';
    const API_BASE = '/engine-mode-console/api';
    const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

    const CSS = [
      '.em-page{display:flex;width:100%;height:100%;min-width:0;min-height:0;overflow:auto;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-size:14px;line-height:1.6;box-sizing:border-box}',
      '.em-wrap{width:100%;max-width:calc(920px + 2 * clamp(24px,4vw,48px));margin:0 auto;padding:28px clamp(24px,4vw,48px) 48px;box-sizing:border-box}',
      '@media (max-width:767px){.em-wrap{padding-left:20px;padding-right:20px}}',
      '.em-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:20px}',
      '.em-title{display:flex;align-items:center;gap:8px;margin:0;font-size:20px;line-height:28px;font-weight:500}',
      '.em-sub{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.em-center{display:flex;align-items:center;justify-content:center;gap:10px;min-height:240px;color:var(--dsw-alias-label-secondary)}',
      '.em-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border-radius:var(--dsw-radius-md,8px);border:0.5px solid var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;cursor:pointer;white-space:nowrap;box-sizing:border-box}',
      '.em-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.em-btn:disabled{opacity:.5;cursor:default}',
      '.em-btn-primary{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);border-color:transparent}',
      '.em-btn-primary:hover:not(:disabled){background:var(--dsw-alias-state-business-primary);filter:brightness(1.06)}',
      '.em-btn-danger{color:var(--dsw-alias-state-error-primary)}',
      '.em-tabs{display:flex;gap:4px;border-bottom:0.5px solid var(--dsw-alias-border-l2);margin-bottom:20px}',
      '.em-tab{position:relative;padding:8px 12px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;cursor:pointer;border-radius:8px 8px 0 0}',
      '.em-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.em-tab[data-active="true"]{color:var(--dsw-alias-label-primary);font-weight:500}',
      '.em-tab[data-active="true"]::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-state-business-primary)}',
      '.em-card{border:0.5px solid var(--dsw-alias-border-l2);border-radius:12px;padding:16px;background:var(--dsw-alias-bg-layer-1,transparent);margin-bottom:16px;box-sizing:border-box}',
      '.em-card h2{margin:0 0 4px;font-size:15px;font-weight:500;line-height:22px}',
      '.em-desc{margin:0 0 12px;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.em-field{display:flex;flex-direction:column;gap:4px;margin-bottom:12px;min-width:0}',
      '.em-label{font-size:13px;font-weight:500;color:var(--dsw-alias-label-primary)}',
      '.em-help{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-input,.em-textarea,.em-select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:var(--dsw-radius-md,8px);border:0.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}',
      '.em-textarea{min-height:120px;resize:vertical;font-family:inherit;line-height:1.6}',
      '.em-input:focus,.em-textarea:focus,.em-select:focus{border-color:var(--dsw-alias-state-business-primary)}',
      '.em-file{font:inherit;font-size:13px;color:var(--dsw-alias-label-secondary);max-width:100%}',
      '.em-row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}',
      '.em-row>.em-field{flex:1 1 220px;margin-bottom:0}',
      '.em-switch-row{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;cursor:pointer}',
      '.em-switch{appearance:none;-webkit-appearance:none;flex:none;width:38px;height:22px;margin:2px 0 0;border-radius:999px;background:var(--dsw-alias-border-l3);position:relative;cursor:pointer;border:none;transition:background .15s}',
      '.em-switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}',
      '.em-switch:checked{background:var(--dsw-alias-state-business-primary)}',
      '.em-switch:checked::after{transform:translateX(16px)}',
      '.em-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.em-alert{border-radius:8px;padding:8px 12px;margin-bottom:14px;font-size:13px;word-break:break-word}',
      '.em-alert-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary)}',
      '.em-alert-ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary)}',
      '.em-list{display:flex;flex-direction:column;gap:10px}',
      '.em-list-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}',
      '.em-count{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-item{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 14px;box-sizing:border-box}',
      '.em-item-main{min-width:0;flex:1 1 auto}',
      '.em-item-title{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-weight:500;word-break:break-word}',
      '.em-badge{display:inline-flex;align-items:center;font-size:11px;line-height:18px;padding:0 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.em-badge-default{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 15%,transparent);color:var(--dsw-alias-state-business-primary)}',
      '.em-badge-model{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);color:var(--dsw-alias-state-business-primary)}',
      '.em-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-item-actions{display:flex;flex:none;flex-wrap:wrap;gap:8px;align-items:center}',
      '.em-empty{border:0.5px dashed var(--dsw-alias-border-l3);border-radius:10px;padding:20px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}',
      '.em-spinner{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:em-spin .8s linear infinite;flex:none}',
      '@keyframes em-spin{to{transform:rotate(360deg)}}',
      '@media (max-width:620px){.em-item{flex-direction:column}.em-item-actions{width:100%}}',
    ].join('\n');

    async function apiRequest(path, options) {
      const init = {
        method: (options && options.method) || 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      };
      if (options && options.body !== undefined) {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(options.body);
      }
      let response;
      try { response = await fetch(API_BASE + path, init); }
      catch (error) { throw new Error('无法连接本机插件服务：' + (error && error.message ? error.message : String(error))); }
      let data = null;
      try { data = await response.json(); } catch (error) { data = null; }
      if (!response.ok || !data || data.ok !== true) {
        throw new Error((data && data.error) || ('请求失败（HTTP ' + response.status + '）'));
      }
      return data;
    }

    function readFileAsDataUrl(file) {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || '')); };
        reader.onerror = function () { reject(new Error('读取本地文件失败，请重试')); };
        reader.readAsDataURL(file);
      });
    }

    function formatTime(iso) {
      if (!iso) return '—';
      try {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '—';
        return date.toLocaleString('zh-CN', { hour12: false });
      } catch (error) { return '—'; }
    }

    function Spinner() {
      return h('span', { className: 'em-spinner', 'aria-hidden': true });
    }

    function EngineModeIcon(props) {
      const size = (props && props.size) || 18;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('circle', { cx: 12, cy: 12, r: 8.5, strokeDasharray: '2.2 3.8' }),
        h('circle', { cx: 12, cy: 12, r: 4.2 }),
        h('path', { d: 'M12 12l5.8-5.8' }),
        h('circle', { cx: 12, cy: 12, r: 1.25, fill: 'currentColor', stroke: 'none' })
      );
    }

    function UploadBox(props) {
      const isFormat = props.kind === 'format';
      const [file, setFile] = useState(null);
      const [name, setName] = useState('');
      const [inputKey, setInputKey] = useState(0);
      const [useModel, setUseModel] = useState(false);
      const llm = props.llm || { available: false };
      const learning = props.busy === 'learn-' + props.kind;
      const anyBusy = props.busy !== '';

      async function submit(event) {
        event.preventDefault();
        if (!file) {
          props.onLocalError(isFormat ? '请先选择一个 .docx 或 .pdf 格式模板文件。' : '请先选择一个 .txt、.md、.docx 或 .pdf 样文文件。');
          return;
        }
        const ok = await props.onLearn(props.kind, file, name, useModel && llm.available);
        if (ok) {
          setFile(null);
          setName('');
          setUseModel(false);
          setInputKey(inputKey + 1);
        }
      }

      return h('form', { className: 'em-card', onSubmit: submit },
        h('h2', null, isFormat ? '上传并蒸馏论文格式模板' : '上传并蒸馏写作风格模板'),
        h('p', { className: 'em-desc' },
          isFormat
            ? '选择一个 .docx 或 .pdf 模板文件（不超过 20 MB）。文件仅保存在本机：DOCX 由 docx_profile.py 蒸馏为 OOXML 格式档案；PDF 由 pdf_profile.py 提取页面尺寸、文本边距与字体字号，生成近似的版面布局档案（不支持扫描件）。'
            : '选择一个 .txt、.md、.docx 或 .pdf 样文文件（不超过 20 MB，至少包含 3 个句子）。文件仅保存在本机，由 style_profile.py 蒸馏为可解释的风格档案；PDF 仅提取可读文本（不支持扫描件）。'),
        h('div', { className: 'em-row' },
          h('div', { className: 'em-field' },
            h('label', { className: 'em-label', htmlFor: 'em-file-' + props.kind }, '选择文件'),
            h('input', {
              key: inputKey,
              id: 'em-file-' + props.kind,
              type: 'file',
              className: 'em-file',
              accept: isFormat ? '.docx,.pdf' : '.txt,.md,.docx,.pdf',
              onChange: function (event) {
                const picked = event.target.files && event.target.files[0];
                setFile(picked || null);
                if (picked && !name.trim()) setName(picked.name.replace(/\.[^.]+$/, ''));
              },
            })
          ),
          h('div', { className: 'em-field' },
            h('label', { className: 'em-label', htmlFor: 'em-name-' + props.kind }, '模板名称'),
            h('input', {
              id: 'em-name-' + props.kind,
              type: 'text',
              className: 'em-input',
              maxLength: 80,
              placeholder: isFormat ? '例如：本科毕业论文格式' : '例如：我的论文写作风格',
              value: name,
              onChange: function (event) { setName(event.target.value); },
            })
          )
        ),
        h('label', { className: 'em-model-row', htmlFor: 'em-use-model-' + props.kind, style: { display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '12px', cursor: llm.available ? 'pointer' : 'not-allowed' } },
          h('input', { id: 'em-use-model-' + props.kind, type: 'checkbox', checked: useModel && llm.available, disabled: !llm.available, onChange: function (event) { setUseModel(event.target.checked); }, style: { marginTop: '3px' } }),
          h('span', null,
            h('span', { className: 'em-label', style: { display: 'block' } }, '使用模型增强蒸馏' + (llm.available ? '（默认模型：' + (llm.provider || '') + ' / ' + (llm.model || '') + '）' : '（当前无可用默认模型）')),
            h('span', { className: 'em-help' }, llm.available ? '启用后，把提取出的版面概要或指标/样文片段发送给当前默认模型，生成结构化的补充蒸馏指引；仅勾选时产生模型调用与 token 消耗。' : '请先在 DSH 模型设置中配置默认模型，或继续使用本地规则蒸馏。')
          )
        ),
        h('div', { className: 'em-actions', style: { marginTop: '12px' } },
          h('button', { type: 'submit', className: 'em-btn em-btn-primary', disabled: learning || anyBusy },
            learning ? h(Spinner) : null,
            learning ? '正在蒸馏…' : '上传并蒸馏'
          )
        )
      );
    }

    function TemplateList(props) {
      const isFormat = props.kind === 'format';
      if (!props.items.length) {
        return h('div', { className: 'em-empty' },
          isFormat ? '还没有论文格式模板。请上传一个 .docx 学校或期刊模板。' : '还没有写作风格模板。请上传一份你喜欢的样文。');
      }
      return h('div', { className: 'em-list' }, props.items.map(function (item) {
        const isDefault = item.id === props.defaultId;
        const summary = item.summary || {};
        const meta = [];
        if (isFormat) {
          meta.push('样式 ' + (summary.styles !== undefined && summary.styles !== null ? summary.styles : '—'));
          meta.push('节设置 ' + (summary.sections !== undefined && summary.sections !== null ? summary.sections : '—'));
        } else {
          meta.push('字符数 ' + (summary.characters !== undefined && summary.characters !== null ? summary.characters : '—'));
          meta.push('句数 ' + (summary.sentences !== undefined && summary.sentences !== null ? summary.sentences : '—'));
          meta.push('平均句长 ' + (summary.meanSentenceLength !== undefined && summary.meanSentenceLength !== null ? summary.meanSentenceLength : '—'));
        }
        if (item.modelEnhanced) meta.push('模型：' + (item.model || '默认模型'));
        meta.push('来源：' + (item.sourceName || '—'));
        meta.push('创建：' + formatTime(item.createdAt));
        return h('div', { key: item.id, className: 'em-item' },
          h('div', { className: 'em-item-main' },
            h('div', { className: 'em-item-title' },
              h('span', null, item.name),
              isDefault ? h('span', { className: 'em-badge em-badge-default' }, '默认') : null,
              item.modelEnhanced ? h('span', { className: 'em-badge em-badge-model' }, '模型增强') : null
            ),
            h('div', { className: 'em-meta' }, meta.map(function (text, index) { return h('span', { key: index }, text); }))
          ),
          h('div', { className: 'em-item-actions' },
            h('button', { type: 'button', className: 'em-btn', disabled: props.busy || isDefault, onClick: function () { props.onSetDefault(props.kind, item); } }, isDefault ? '当前默认' : '设为默认'),
            h('button', { type: 'button', className: 'em-btn em-btn-danger', disabled: props.busy, onClick: function () { props.onDelete(props.kind, item); } }, '删除')
          )
        );
      }));
    }

    function EngineModePage(props) {
      const ctx = props.ctx;
      const [data, setData] = useState(null);
      const [config, setConfig] = useState(null);
      const [loading, setLoading] = useState(true);
      const [loadError, setLoadError] = useState('');
      const [tab, setTab] = useState('config');
      const [busy, setBusy] = useState('');
      const [notice, setNotice] = useState('');
      const [error, setError] = useState('');
      const alive = useRef(true);

      useEffect(function () {
        alive.current = true;
        return function () { alive.current = false; };
      }, []);

      async function refresh(showLoader) {
        if (showLoader) setLoading(true);
        setLoadError('');
        try {
          const res = await apiRequest('/state');
          if (!alive.current) return;
          setData({ formats: res.formats || [], styles: res.styles || [], llm: res.llm || { available: false } });
          setConfig(res.config);
        } catch (err) {
          if (!alive.current) return;
          setLoadError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current && showLoader) setLoading(false);
        }
      }

      useEffect(function () { refresh(true); }, []);

      function clearMessages() { setError(''); setNotice(''); }

      async function saveConfig(patch) {
        clearMessages();
        setBusy('config');
        try {
          const payload = patch || {
            intentGuard: !!(config && config.intentGuard),
            reviewLoop: !!(config && config.reviewLoop),
            customInstructions: (config && config.customInstructions) || '',
            defaultFormatProfileId: (config && config.defaultFormatProfileId) || '',
            defaultStyleProfileId: (config && config.defaultStyleProfileId) || '',
          };
          const res = await apiRequest('/config', { method: 'POST', body: payload });
          if (!alive.current) return;
          setConfig(res.config);
          setNotice('配置已保存，对新建或重启后的工程模式会话生效。');
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function setDefault(kind, item) {
        if (busy) return;
        clearMessages();
        setBusy('default');
        try {
          const patch = kind === 'format' ? { defaultFormatProfileId: item.id } : { defaultStyleProfileId: item.id };
          const res = await apiRequest('/config', { method: 'POST', body: patch });
          if (!alive.current) return;
          setConfig(res.config);
          setNotice('已将「' + item.name + '」设为默认' + (kind === 'format' ? '论文格式模板' : '写作风格模板') + '。');
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function learn(kind, file, name, useModel) {
        clearMessages();
        if (file.size > MAX_UPLOAD_BYTES) {
          setError('文件超过 20 MB 限制，请压缩或更换文件。');
          return false;
        }
        setBusy('learn-' + kind);
        try {
          const dataUrl = await readFileAsDataUrl(file);
          const comma = dataUrl.indexOf(',');
          const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
          const res = await apiRequest('/learn/' + kind, {
            method: 'POST',
            body: { name: name, fileName: file.name, dataBase64: base64, useModel: !!useModel },
          });
          if (!alive.current) return false;
          setNotice('已上传并蒸馏' + (kind === 'format' ? '论文格式模板' : '写作风格模板') + '「' + res.entry.name + '」' + (res.entry.modelEnhanced ? '（已由模型增强）' : '') + '。');
          await refresh(false);
          return true;
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
          return false;
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function deleteProfile(kind, item) {
        if (busy) return;
        if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
          const ok = window.confirm('确定删除「' + item.name + '」？其蒸馏档案和上传的源文件将从本机移除。');
          if (!ok) return;
        }
        clearMessages();
        setBusy('delete');
        try {
          await apiRequest('/delete', { method: 'POST', body: { kind: kind, id: item.id } });
          if (!alive.current) return;
          await refresh(false);
          setNotice('已删除「' + item.name + '」。');
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current) setBusy('');
        }
      }

      function goBack() {
        try {
          if (ctx && ctx.layout && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel(null);
        } catch (err) { /* the sidebar still offers other entries */ }
      }

      if (loading && !config) {
        return h('div', { className: 'em-page' },
          h('style', null, CSS),
          h('div', { className: 'em-center' }, h(Spinner), h('span', null, '正在读取工程模式配置…'))
        );
      }

      if (loadError && !config) {
        return h('div', { className: 'em-page' },
          h('style', null, CSS),
          h('div', { className: 'em-wrap' },
            h('div', { className: 'em-head' },
              h('div', null, h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台')),
              h('button', { type: 'button', className: 'em-btn', onClick: goBack }, '返回会话')
            ),
            h('div', { className: 'em-alert em-alert-error' }, '读取配置失败：' + loadError),
            h('button', { type: 'button', className: 'em-btn em-btn-primary', onClick: function () { refresh(true); } }, '重试')
          )
        );
      }

      const formats = (data && data.formats) || [];
      const styles = (data && data.styles) || [];
      const configValue = config || { intentGuard: true, reviewLoop: false, customInstructions: '', defaultFormatProfileId: '', defaultStyleProfileId: '' };
      const tabs = [
        { id: 'config', label: '基础配置' },
        { id: 'format', label: '论文格式模板' },
        { id: 'style', label: '写作风格模板' },
      ];

      function renderConfig() {
        return h('div', null,
          h('div', { className: 'em-card' },
            h('h2', null, '行为与提示词'),
            h('p', { className: 'em-desc' }, '配置保存在本机 DSH 数据目录的 engine-mode/config.json，作用于之后创建的工程模式会话。'),
            h('label', { className: 'em-switch-row', htmlFor: 'em-intent-guard' },
              h('span', null,
                h('span', { className: 'em-label', style: { display: 'block' } }, '操作者意图优先规则'),
                h('span', { className: 'em-help' }, '开启时，native.mjs 会向工程模式会话注入意图优先与关键操作拦截提示。')
              ),
              h('input', {
                id: 'em-intent-guard', type: 'checkbox', role: 'switch', className: 'em-switch',
                checked: !!configValue.intentGuard,
                onChange: function (event) {
                  const value = event.target.checked;
                  setConfig(function (current) { return Object.assign({}, current, { intentGuard: value }); });
                },
              })
            ),
            h('label', { className: 'em-switch-row', htmlFor: 'em-review-loop', style: { marginTop: '16px' } },
              h('span', null,
                h('span', { className: 'em-label', style: { display: 'block' } }, '循环审核'),
                h('span', { className: 'em-help' }, '开启后，工程模式会话在交付前应按任务书与交付物执行 engineering-review 循环（提交、审查、修改、复审），并以 review_gate.py check 返回 0 作为通过证据；关闭时保持按任务单独启用。')
              ),
              h('input', {
                id: 'em-review-loop', type: 'checkbox', role: 'switch', className: 'em-switch',
                checked: !!configValue.reviewLoop,
                onChange: function (event) {
                  const value = event.target.checked;
                  setConfig(function (current) { return Object.assign({}, current, { reviewLoop: value }); });
                },
              })
            ),
            h('div', { className: 'em-field', style: { marginTop: '16px', marginBottom: 0 } },
              h('label', { className: 'em-label', htmlFor: 'em-custom-instructions' }, '自定义工程指引'),
              h('textarea', {
                id: 'em-custom-instructions', className: 'em-textarea', maxLength: 8000,
                placeholder: '例如：论文正文使用中文，术语中英对照；机械图纸优先采用 GB/T 标准；每次修改后先列出自检清单…',
                value: configValue.customInstructions || '',
                onChange: function (event) {
                  const value = event.target.value;
                  setConfig(function (current) { return Object.assign({}, current, { customInstructions: value }); });
                },
              }),
              h('span', { className: 'em-help' }, '会追加到工程模式系统提示词，最多 8000 字符。')
            )
          ),
          h('div', { className: 'em-card' },
            h('h2', null, '默认模板'),
            h('p', { className: 'em-desc' }, '选择后，工程模式会话的系统提示词会标明默认档案路径，供 document-format-studio / writing-style-studio 技能优先使用。'),
            h('div', { className: 'em-row' },
              h('div', { className: 'em-field' },
                h('label', { className: 'em-label', htmlFor: 'em-default-format' }, '默认论文格式模板'),
                h('select', {
                  id: 'em-default-format', className: 'em-select', value: configValue.defaultFormatProfileId || '',
                  onChange: function (event) { const value = event.target.value; setConfig(function (current) { return Object.assign({}, current, { defaultFormatProfileId: value }); }); },
                },
                  h('option', { value: '' }, formats.length ? '未设置' : '尚未上传模板'),
                  formats.map(function (item) { return h('option', { key: item.id, value: item.id }, item.name); })
                )
              ),
              h('div', { className: 'em-field' },
                h('label', { className: 'em-label', htmlFor: 'em-default-style' }, '默认写作风格模板'),
                h('select', {
                  id: 'em-default-style', className: 'em-select', value: configValue.defaultStyleProfileId || '',
                  onChange: function (event) { const value = event.target.value; setConfig(function (current) { return Object.assign({}, current, { defaultStyleProfileId: value }); }); },
                },
                  h('option', { value: '' }, styles.length ? '未设置' : '尚未上传模板'),
                  styles.map(function (item) { return h('option', { key: item.id, value: item.id }, item.name); })
                )
              )
            )
          ),
          h('div', { className: 'em-actions' },
            h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: function () { saveConfig(null); } },
              busy === 'config' ? h(Spinner) : null,
              busy === 'config' ? '正在保存…' : '保存配置'
            )
          )
        );
      }

      function renderTemplates(kind) {
        const isFormat = kind === 'format';
        const items = isFormat ? formats : styles;
        const defaultId = isFormat ? configValue.defaultFormatProfileId : configValue.defaultStyleProfileId;
        return h('div', null,
          h(UploadBox, {
            kind: kind, busy: busy, onLearn: learn, llm: (data && data.llm) || { available: false },
            onLocalError: function (message) { clearMessages(); setError(message); },
          }),
          h('div', { className: 'em-card' },
            h('div', { className: 'em-list-head' },
              h('h2', null, isFormat ? '已蒸馏的论文格式模板' : '已蒸馏的写作风格模板'),
              h('span', { className: 'em-count' }, items.length + ' 个')
            ),
            h('p', { className: 'em-desc', style: { marginTop: '4px' } },
              isFormat
                ? '格式档案是近似字段提取，真实论文排版仍需用 Office 工具渲染复核；操作者的明确要求优先于模板默认值。'
                : '风格档案只描述近似、可解释的写作特征，不构成 AI 检测分数，也不保证任何检测结果。'
            ),
            h(TemplateList, {
              kind: kind, items: items, defaultId: defaultId, busy: busy !== '',
              onSetDefault: setDefault, onDelete: deleteProfile,
            })
          )
        );
      }

      return h('div', { className: 'em-page' },
        h('style', null, CSS),
        h('div', { className: 'em-wrap' },
          h('div', { className: 'em-head' },
            h('div', null,
              h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台'),
              h('p', { className: 'em-sub' }, '调整插件配置，上传并蒸馏论文格式模板与写作风格模板。')
            ),
            h('button', { type: 'button', className: 'em-btn', onClick: goBack }, '返回会话')
          ),
          notice ? h('div', { className: 'em-alert em-alert-ok', role: 'status' }, notice) : null,
          error ? h('div', { className: 'em-alert em-alert-error', role: 'alert' }, error) : null,
          h('div', { className: 'em-tabs', role: 'tablist', 'aria-label': '工程模式控制台' },
            tabs.map(function (item) {
              return h('button', {
                key: item.id, type: 'button', role: 'tab', className: 'em-tab', 'data-active': tab === item.id ? 'true' : 'false',
                'aria-selected': tab === item.id, onClick: function () { clearMessages(); setTab(item.id); },
              }, item.label);
            })
          ),
          tab === 'config' ? renderConfig() : null,
          tab === 'format' ? renderTemplates('format') : null,
          tab === 'style' ? renderTemplates('style') : null
        )
      );
    }

    function apply(ctx) {
      const disposers = [];
      const keep = function (disposer) { if (typeof disposer === 'function') disposers.push(disposer); };
      keep(ctx.slots.inject('main', function () {
        return ctx.slots.register({ name: 'main', key: PANEL_ID }, function (ownerProps) {
          return h(EngineModePage, { ctx: ctx, ownerProps: ownerProps });
        });
      }));
      keep(ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 15, label: '工程模式' }, EngineModeIcon);
      }));
      return function () {
        for (const dispose of disposers.reverse()) {
          try { dispose(); } catch (error) { /* already collapsed */ }
        }
        try {
          if (ctx.layout && ctx.layout.panelInfo && typeof ctx.layout.panelInfo.getSnapshot === 'function') {
            const snapshot = ctx.layout.panelInfo.getSnapshot();
            if (snapshot && snapshot.activePanelId === PANEL_ID && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel(null);
          }
        } catch (error) { /* leave another panel untouched */ }
      };
    }

    return { inject: ['slots', 'layout'], apply: apply };
  },
});
