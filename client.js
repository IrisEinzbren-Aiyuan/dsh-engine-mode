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
      '.em-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-empty{border:0.5px dashed var(--dsw-alias-border-l3);border-radius:10px;padding:20px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}',
      '.em-spinner{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:em-spin .8s linear infinite;flex:none}',
      '@keyframes em-spin{to{transform:rotate(360deg)}}',
      '@media (max-width:620px){.em-item{flex-direction:column}}',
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

    function formatTime(iso) {
      if (!iso) return '—';
      try {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '—';
        return date.toLocaleString('zh-CN', { hour12: false });
      } catch (error) { return '—'; }
    }

    function formatSize(bytes) {
      if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—';
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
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

    function TemplateFolderList(props) {
      const items = props.items || [];
      if (!items.length) {
        return h('div', { className: 'em-empty' }, props.folder
          ? '该文件夹内暂未发现文档模板（.docx / .dotx / .doc / .pdf）。请确认路径正确并放入模板文件。'
          : '尚未指定模板文件夹。请在上方填写模板文件夹的绝对路径并保存。');
      }
      return h('div', { className: 'em-list' }, items.map(function (item, index) {
        const meta = [];
        if (item.ext) meta.push(item.ext.toUpperCase());
        meta.push('大小 ' + formatSize(item.size));
        meta.push('修改 ' + formatTime(item.modifiedAt));
        return h('div', { key: item.path || index, className: 'em-item' },
          h('div', { className: 'em-item-main' },
            h('div', { className: 'em-item-title' }, h('span', null, item.name)),
            h('div', { className: 'em-meta' }, meta.map(function (text, i) { return h('span', { key: i }, text); }))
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
          setData({ templates: res.templates || [] });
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

      async function saveConfig() {
        clearMessages();
        setBusy('config');
        try {
          const payload = {
            intentGuard: !!(config && config.intentGuard),
            reviewLoop: !!(config && config.reviewLoop),
            customInstructions: (config && config.customInstructions) || '',
            templateFolder: (config && config.templateFolder) || '',
          };
          const res = await apiRequest('/config', { method: 'POST', body: payload });
          if (!alive.current) return;
          setConfig(res.config);
          setNotice('配置已保存，对新建或重启后的工程模式会话生效。');
          await refresh(false);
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

      const templates = (data && data.templates) || [];
      const configValue = config || { intentGuard: true, reviewLoop: false, customInstructions: '', templateFolder: '' };
      const tabs = [
        { id: 'config', label: '基础配置' },
        { id: 'templates', label: '模板文件夹' },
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
                h('span', { className: 'em-help' }, '开启后，工程模式会话在交付前应按任务书与交付物执行 engineering-review 循环（提交、审查、修改、复审），并以 review_gate.js check 返回 0 作为通过证据；关闭时保持按任务单独启用。')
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
          h('div', { className: 'em-actions' },
            h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: saveConfig },
              busy === 'config' ? h(Spinner) : null,
              busy === 'config' ? '正在保存…' : '保存配置'
            )
          )
        );
      }

      function renderTemplates() {
        return h('div', null,
          h('div', { className: 'em-card' },
            h('h2', null, '论文模板文件夹'),
            h('p', { className: 'em-desc' }, '指定一个存放论文模板的文件夹（绝对路径）。工程模式会话在撰写或排版论文时，会从该文件夹自动匹配最合适的模板（.docx / .dotx / .doc / .pdf 等），复制副本后套用，不会修改模板文件夹中的原文件。'),
            h('div', { className: 'em-field' },
              h('label', { className: 'em-label', htmlFor: 'em-template-folder' }, '模板文件夹路径'),
              h('input', {
                id: 'em-template-folder', type: 'text', className: 'em-input', maxLength: 2000,
                placeholder: '例如：D:\\资料\\论文模板',
                value: configValue.templateFolder || '',
                onChange: function (event) {
                  const value = event.target.value;
                  setConfig(function (current) { return Object.assign({}, current, { templateFolder: value }); });
                },
              }),
              h('span', { className: 'em-help' }, '必须是本机绝对路径；保存时会校验该目录是否存在。留空表示不使用模板文件夹。')
            ),
            h('div', { className: 'em-actions' },
              h('button', { type: 'button', className: 'em-btn', disabled: busy !== '', onClick: function () { refresh(false); } }, '扫描 / 刷新'),
              h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: saveConfig },
                busy === 'config' ? h(Spinner) : null,
                busy === 'config' ? '正在保存…' : '保存配置'
              )
            )
          ),
          h('div', { className: 'em-card' },
            h('div', { className: 'em-list-head' },
              h('h2', null, '已识别的模板文件'),
              h('span', { className: 'em-count' }, templates.length + ' 个')
            ),
            h('p', { className: 'em-desc', style: { marginTop: '4px' } }, '仅统计模板文件夹中的文档模板（.docx / .dotx / .doc / .dotm / .pdf）；此列表只读，不会修改原文件。'),
            h(TemplateFolderList, { items: templates, folder: configValue.templateFolder })
          )
        );
      }

      return h('div', { className: 'em-page' },
        h('style', null, CSS),
        h('div', { className: 'em-wrap' },
          h('div', { className: 'em-head' },
            h('div', null,
              h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台'),
              h('p', { className: 'em-sub' }, '调整插件配置，指定论文模板文件夹并扫描可用模板。')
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
          tab === 'templates' ? renderTemplates() : null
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
